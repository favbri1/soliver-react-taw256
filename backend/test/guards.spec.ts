import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JwtService } from '@nestjs/jwt'
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard'
import { RolesGuard } from '../src/common/guards/roles.guard'
import { IS_PUBLIC_KEY } from '../src/common/decorators/public.decorator'
import { ROLES_KEY } from '../src/common/decorators/roles.decorator'
import { getClientInfo } from '../src/common/http/client-info'
import { TEST_SECRET } from './helpers/world'

const jwt = new JwtService({ secret: TEST_SECRET })
const reflectorWith = (meta: Record<string, unknown>) => ({ getAllAndOverride: (key: string) => meta[key] }) as any
const ctxFor = (req: any) => ({ switchToHttp: () => ({ getRequest: () => req }), getHandler: () => null, getClass: () => null }) as any
const fails = async (p: Promise<unknown> | (() => unknown), code: number) => {
  try {
    await (typeof p === 'function' ? p() : p)
  } catch (e: any) {
    assert.equal(e.getStatus(), code)
    return e.getResponse()
  }
  throw new Error('debía fallar')
}

describe('JwtAuthGuard', () => {
  const guard = (meta: Record<string, unknown> = {}) => new JwtAuthGuard(reflectorWith(meta), jwt)
  const access = (extra: object = {}) => jwt.signAsync({ sub: 'USR-001', username: 'admin', fullName: 'Admin', role: 'Administrador', type: 'access', ...extra }, { expiresIn: '1h' })

  it('rutas @Public pasan sin token', async () => {
    assert.equal(await guard({ [IS_PUBLIC_KEY]: true }).canActivate(ctxFor({ headers: {} })), true)
  })
  it('sin token → 401', async () => {
    const body = await fails(guard().canActivate(ctxFor({ headers: {} })), 401)
    assert.equal(body.code, 'NO_TOKEN')
  })
  it('token válido deja pasar y adjunta el usuario', async () => {
    const req: any = { headers: { authorization: `Bearer ${await access()}` } }
    assert.equal(await guard().canActivate(ctxFor(req)), true)
    assert.deepEqual(req.user, { id: 'USR-001', username: 'admin', fullName: 'Admin', role: 'Administrador' })
  })
  it('token manipulado, expirado o de otro tipo (CAPTCHA) → 401', async () => {
    const good = await access()
    const tampered = good.slice(0, -3) + 'abc'
    assert.equal((await fails(guard().canActivate(ctxFor({ headers: { authorization: `Bearer ${tampered}` } })), 401)).code, 'INVALID_TOKEN')
    const expired = await jwt.signAsync({ sub: 'x', username: 'a', fullName: 'a', role: 'Empleado', type: 'access' }, { expiresIn: -10 })
    await fails(guard().canActivate(ctxFor({ headers: { authorization: `Bearer ${expired}` } })), 401)
    const captcha = await jwt.signAsync({ type: 'captcha', n: 'x', h: 'y' }, { expiresIn: '5m' })
    await fails(guard().canActivate(ctxFor({ headers: { authorization: `Bearer ${captcha}` } })), 401)
  })
  it('token firmado con otro secreto → 401', async () => {
    const other = await new JwtService({ secret: 'otro-secreto-distinto-123456789012' }).signAsync({ sub: 'x', username: 'a', fullName: 'a', role: 'Administrador', type: 'access' }, { expiresIn: '1h' })
    await fails(guard().canActivate(ctxFor({ headers: { authorization: `Bearer ${other}` } })), 401)
  })
})

describe('RolesGuard', () => {
  const guard = (roles?: string[]) => new RolesGuard(reflectorWith(roles ? { [ROLES_KEY]: roles } : {}))
  it('sin @Roles deja pasar a cualquier usuario autenticado', () => {
    assert.equal(guard().canActivate(ctxFor({ user: { role: 'Empleado' } })), true)
  })
  it('@Roles("Administrador") permite al administrador y rechaza al empleado con 403', async () => {
    assert.equal(guard(['Administrador']).canActivate(ctxFor({ user: { role: 'Administrador' } })), true)
    await fails(() => guard(['Administrador']).canActivate(ctxFor({ user: { role: 'Empleado' } })), 403)
    await fails(() => guard(['Administrador']).canActivate(ctxFor({})), 403)
  })
})

describe('getClientInfo', () => {
  it('toma la IP (sin prefijo IPv6) y detecta el navegador', () => {
    const info = getClientInfo({ ip: '::ffff:190.1.2.3', headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36' } })
    assert.deepEqual(info, { ip: '190.1.2.3', browser: 'Chrome 120 · Windows' })
  })
  it('sin datos devuelve valores seguros', () => {
    assert.deepEqual(getClientInfo({ headers: {} }), { ip: 'desconocida', browser: 'Navegador desconocido' })
  })
})
