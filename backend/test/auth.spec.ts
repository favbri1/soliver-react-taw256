import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { CTX, makeWorld, solveCaptcha, status, type World } from './helpers/world'

const ADMIN = { username: 'admin', password: 'Morenada#2026' }
const realNow = Date.now
let offset = 0

describe('Autenticación (login, CAPTCHA, bloqueo, log de accesos)', () => {
  let w: World
  beforeEach(async () => {
    offset = 0
    Date.now = () => realNow() + offset
    w = makeWorld()
    await w.seed.seedUsers()
  })
  afterEach(() => {
    Date.now = realNow
  })

  const login = async (username: string, password: string) => w.auth.login({ username, password, ...(await solveCaptcha(w)) }, CTX)

  it('login correcto devuelve JWT y usuario SIN hash de contraseña', async () => {
    const r = await login(ADMIN.username, ADMIN.password)
    assert.ok(r.accessToken.split('.').length === 3)
    assert.equal(r.user.role, 'Administrador')
    assert.equal('passwordHash' in r.user, false)
    const payload = await w.jwt.verifyAsync<any>(r.accessToken)
    assert.equal(payload.type, 'access')
    assert.equal(payload.username, 'admin')
  })

  it('las contraseñas se guardan cifradas (nunca en texto plano)', async () => {
    const stored = (await w.users.findByUsername('admin'))!.passwordHash
    assert.ok(stored.startsWith('$2'), stored)
    assert.equal(stored.includes('Morenada'), false)
  })

  it('login por correo también funciona', async () => {
    const r = await login('ADMIN@soliver.bo', ADMIN.password)
    assert.equal(r.user.username, 'admin')
  })

  it('CAPTCHA: sin token o con respuesta incorrecta se rechaza y NO cuenta como intento', async () => {
    const noCaptcha = await status(w.auth.login({ username: 'admin', password: ADMIN.password }, CTX))
    assert.equal(noCaptcha.status, 400)
    assert.equal(noCaptcha.body.code, 'CAPTCHA_INVALID')
    const c = await w.captcha.create()
    const bad = await status(w.auth.login({ username: 'admin', password: ADMIN.password, captchaToken: c.token, captchaAnswer: 'ZZZZZ' }, CTX))
    assert.equal(bad.body.code, 'CAPTCHA_INVALID')
    // Sigue teniendo los 3 intentos completos.
    const wrong = await status(login('admin', 'mala1'))
    assert.equal(wrong.body.attemptsLeft, 2)
  })

  it('CAPTCHA: cada token solo se acepta una vez (anti-repetición)', async () => {
    const c = await solveCaptcha(w)
    await w.auth.login({ username: 'admin', password: ADMIN.password, ...c }, CTX)
    const again = await status(w.auth.login({ username: 'admin', password: ADMIN.password, ...c }, CTX))
    assert.equal(again.body.code, 'CAPTCHA_INVALID')
  })

  it('CAPTCHA: un token de acceso no sirve como CAPTCHA y uno de CAPTCHA no sirve como sesión', async () => {
    const { accessToken } = await login(ADMIN.username, ADMIN.password)
    assert.equal(await w.captcha.verify(accessToken, 'ABCDE'), false)
    const c = await w.captcha.create()
    const payload = await w.jwt.verifyAsync<any>(c.token)
    assert.equal(payload.type, 'captcha')
  })

  it('3 intentos fallidos bloquean (HTTP 429) y la contraseña correcta tampoco entra durante el bloqueo', async () => {
    const a = await status(login('admin', 'x1'))
    assert.deepEqual([a.status, a.body.code, a.body.attemptsLeft], [401, 'INVALID_CREDENTIALS', 2])
    const b = await status(login('admin', 'x2'))
    assert.equal(b.body.attemptsLeft, 1)
    const c = await status(login('admin', 'x3'))
    assert.deepEqual([c.status, c.body.code, c.body.remainingSeconds], [429, 'LOCKED', 60])
    const d = await status(login('admin', ADMIN.password))
    assert.deepEqual([d.status, d.body.code], [429, 'LOCKED'])
  })

  it('el bloqueo termina pasado el tiempo y el contador se reinicia', async () => {
    for (const p of ['x1', 'x2', 'x3']) await status(login('admin', p)).catch(() => undefined)
    offset += 30_000
    const mid = await status(login('admin', ADMIN.password))
    assert.ok(mid.body.remainingSeconds <= 30 && mid.body.remainingSeconds > 0)
    offset += 31_000
    const ok = await login('admin', ADMIN.password)
    assert.ok(ok.accessToken)
    // Tras un login correcto vuelve a tener 3 intentos.
    const f = await status(login('admin', 'otra'))
    assert.equal(f.body.attemptsLeft, 2)
  })

  it('"admin" y "admin@soliver.bo" cuentan contra la MISMA cuenta (no se duplican los intentos)', async () => {
    await status(login('admin', 'x1'))
    await status(login('admin@soliver.bo', 'x2'))
    const third = await status(login('ADMIN', 'x3'))
    assert.equal(third.body.code, 'LOCKED')
  })

  it('usuarios inexistentes se comportan igual (no revela qué cuentas existen) y también se bloquean', async () => {
    const a = await status(login('fantasma', 'x'))
    assert.deepEqual([a.status, a.body.code, a.body.attemptsLeft], [401, 'INVALID_CREDENTIALS', 2])
    await status(login('fantasma', 'x'))
    const c = await status(login('fantasma', 'x'))
    assert.equal(c.body.code, 'LOCKED')
  })

  it('bloquear a un usuario no afecta a otro', async () => {
    for (const p of ['x1', 'x2', 'x3']) await status(login('admin', p))
    const r = await login('empleado', 'Tinku@2026!')
    assert.equal(r.user.role, 'Empleado')
  })

  it('LOG DE ACCESOS: registra ingreso, salida, intento fallido y bloqueo con usuario, IP, navegador y hora', async () => {
    await status(login('admin', 'x1'))
    await status(login('admin', 'x2'))
    await status(login('admin', 'x3'))
    offset += 61_000
    await login('admin', ADMIN.password)
    await w.auth.logout({ username: 'admin' }, CTX)
    const log = await w.audit.list()
    const events = log.map((l) => l.event)
    assert.deepEqual(new Set(events), new Set(['Ingreso', 'Salida', 'Intento fallido', 'Bloqueo']))
    assert.equal(log[0].event, 'Salida') // más reciente primero
    assert.ok(log.every((l) => l.ip === CTX.ip && l.browser === CTX.browser && l.username && !Number.isNaN(Date.parse(l.dateTime))))
    assert.equal(log.filter((l) => l.event === 'Intento fallido').length, 3)
  })

  it('me() devuelve el usuario sin hash', async () => {
    const { user } = await login('empleado', 'Tinku@2026!')
    const me = await w.auth.me(user.id)
    assert.equal(me.username, 'empleado')
    assert.equal('passwordHash' in me, false)
  })
})

describe('Registro con política de contraseña', () => {
  let w: World
  beforeEach(async () => {
    w = makeWorld()
    await w.seed.seedUsers()
  })
  const base = { fullName: 'Ana Pérez Gómez', username: 'ana', email: 'ana@mail.com', password: 'Abcdef12' }

  it('rechaza contraseña débil (incluso si se llama a la API directamente)', async () => {
    for (const pwd of ['abc', 'abcdefgh', 'Password#123', 'Ana#2026ana']) {
      const r = await status(w.auth.register({ ...base, password: pwd }))
      assert.equal(r.status, 400, pwd)
      assert.equal(r.body.field, 'password')
    }
  })

  it('acepta intermedia y fuerte, asigna rol Empleado y guarda el hash', async () => {
    const mid = await w.auth.register(base)
    assert.equal(mid.role, 'Empleado')
    assert.equal('passwordHash' in mid, false)
    const strong = await w.auth.register({ ...base, username: 'ana2', email: 'ana2@mail.com', password: 'Cuy#Fuerte2026!' })
    assert.equal(strong.role, 'Empleado')
    const stored = (await w.users.findByUsername('ana'))!.passwordHash
    assert.ok(stored.startsWith('$2') && !stored.includes('Abcdef12'))
  })

  it('rechaza usuario o correo repetidos (sin distinguir mayúsculas) con 409', async () => {
    const u = await status(w.auth.register({ ...base, username: 'ADMIN' }))
    assert.deepEqual([u.status, u.body.field], [409, 'username'])
    const e = await status(w.auth.register({ ...base, email: 'Admin@Soliver.bo' }))
    assert.deepEqual([e.status, e.body.field], [409, 'email'])
  })

  it('valida nombre, usuario y correo', async () => {
    assert.equal((await status(w.auth.register({ ...base, fullName: 'Ana' }))).body.field, 'fullName')
    assert.equal((await status(w.auth.register({ ...base, username: 'a b' }))).body.field, 'username')
    assert.equal((await status(w.auth.register({ ...base, email: 'sin-arroba' }))).body.field, 'email')
  })

  it('el usuario nuevo puede ingresar', async () => {
    await w.auth.register(base)
    const r = await w.auth.login({ username: 'ana', password: 'Abcdef12', ...(await solveCaptcha(w)) }, CTX)
    assert.equal(r.user.username, 'ana')
  })
})

describe('Recuperación de contraseña', () => {
  let w: World
  beforeEach(async () => {
    offset = 0
    Date.now = () => realNow() + offset
    w = makeWorld()
    await w.seed.seedUsers()
  })
  afterEach(() => {
    Date.now = realNow
  })

  it('genera un código de 6 dígitos, lo "envía" por correo y no lo guarda en claro', async () => {
    const r = await w.auth.forgotPassword({ identifier: 'empleado@soliver.bo' })
    assert.match(r.demoCode!, /^\d{6}$/)
    assert.equal(r.expiresInMinutes, 10)
    assert.deepEqual(w.mailed, [{ to: 'empleado@soliver.bo', code: r.demoCode }])
    const stored = JSON.stringify(w.r.resets.rows)
    assert.equal(stored.includes(r.demoCode!), false)
  })

  it('con EXPOSE_RESET_CODE=false la API no devuelve el código', async () => {
    const w2 = makeWorld({ 'auth.exposeResetCode': false })
    await w2.seed.seedUsers()
    const r = await w2.auth.forgotPassword({ identifier: 'admin' })
    assert.equal(r.demoCode, undefined)
    assert.equal(w2.mailed.length, 1)
  })

  it('cuenta inexistente: misma respuesta, sin código y sin correo (no se revela qué cuentas existen)', async () => {
    const r = await w.auth.forgotPassword({ identifier: 'nadie@x.com' })
    assert.deepEqual(r, { expiresInMinutes: 10 })
    assert.equal(w.mailed.length, 0)
  })

  it('flujo completo: código + contraseña nueva; la vieja deja de servir; se desbloquea la cuenta', async () => {
    const solved = async () => ({ ...(await solveCaptcha(w)) })
    for (const p of ['x1', 'x2', 'x3']) await status(w.auth.login({ username: 'empleado', password: p, ...(await solved()) }, CTX))
    const lockedNow = await status(w.auth.login({ username: 'empleado', password: 'Tinku@2026!', ...(await solved()) }, CTX))
    assert.equal(lockedNow.body.code, 'LOCKED')

    const { demoCode } = await w.auth.forgotPassword({ identifier: 'empleado' })
    assert.deepEqual(await w.auth.resetPassword({ identifier: 'empleado', code: demoCode!, newPassword: 'Nueva#Clave2026' }), { ok: true })

    const old = await status(w.auth.login({ username: 'empleado', password: 'Tinku@2026!', ...(await solved()) }, CTX))
    assert.equal(old.body.code, 'INVALID_CREDENTIALS') // ya no está bloqueada, pero la clave vieja no sirve
    const ok = await w.auth.login({ username: 'empleado', password: 'Nueva#Clave2026', ...(await solved()) }, CTX)
    assert.equal(ok.user.username, 'empleado')
  })

  it('el código es de un solo uso', async () => {
    const { demoCode } = await w.auth.forgotPassword({ identifier: 'admin' })
    await w.auth.resetPassword({ identifier: 'admin', code: demoCode!, newPassword: 'Otra#Clave2026' })
    const again = await status(w.auth.resetPassword({ identifier: 'admin', code: demoCode!, newPassword: 'Mas#Clave2026x' }))
    assert.equal(again.body.code, 'INVALID_CODE')
  })

  it('código incorrecto, vencido o con demasiados intentos → mismo error genérico', async () => {
    const wrong = await status(w.auth.resetPassword({ identifier: 'admin', code: '000000', newPassword: 'Otra#Clave2026' }))
    assert.equal(wrong.body.code, 'INVALID_CODE') // ni siquiera hay solicitud

    const a = await w.auth.forgotPassword({ identifier: 'admin' })
    const bad = a.demoCode === '999999' ? '111111' : '999999'
    for (let i = 0; i < 5; i++) assert.equal((await status(w.auth.resetPassword({ identifier: 'admin', code: bad, newPassword: 'Otra#Clave2026' }))).body.code, 'INVALID_CODE')
    // Tras 5 fallos, ni el código correcto sirve.
    assert.equal((await status(w.auth.resetPassword({ identifier: 'admin', code: a.demoCode!, newPassword: 'Otra#Clave2026' }))).body.code, 'INVALID_CODE')

    const b = await w.auth.forgotPassword({ identifier: 'admin' })
    offset += 11 * 60_000
    assert.equal((await status(w.auth.resetPassword({ identifier: 'admin', code: b.demoCode!, newPassword: 'Otra#Clave2026' }))).body.code, 'INVALID_CODE')
  })

  it('exige contraseña nueva fuerte y distinta de la actual', async () => {
    const { demoCode } = await w.auth.forgotPassword({ identifier: 'admin' })
    const weak = await status(w.auth.resetPassword({ identifier: 'admin', code: demoCode!, newPassword: 'abc' }))
    assert.deepEqual([weak.status, weak.body.field], [400, 'password'])
    const same = await status(w.auth.resetPassword({ identifier: 'admin', code: demoCode!, newPassword: 'Morenada#2026' }))
    assert.match(same.body.message, /distinta/)
    // Los errores de contraseña NO gastan el código: con una buena sigue funcionando.
    assert.deepEqual(await w.auth.resetPassword({ identifier: 'admin', code: demoCode!, newPassword: 'Nueva#Clave2026' }), { ok: true })
  })
})
