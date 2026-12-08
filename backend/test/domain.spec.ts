import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { captchaSvg, normalizeCaptchaAnswer, randomCaptchaCode } from '../src/domain/captcha'
import { buildDashboard, lastMonths } from '../src/domain/dashboard'
import { dayKey, daysBetweenKeys, hoursBetween, overlaps, shiftNaiveIso } from '../src/domain/dates'
import { calculateReturnFee, deriveCondition } from '../src/domain/fees'
import { makeId, makeReservationCode, nextNumber } from '../src/domain/ids'
import { lockInfo, registerFailure } from '../src/domain/lockout'
import { maskName, normalizePhone } from '../src/domain/names'
import { evaluatePassword, validateNewPassword } from '../src/domain/password'
import { calcOrder, canBeSold } from '../src/domain/pricing'
import { validateFullName, validatePhone, validateSalePrice } from '../src/domain/validators'
import { buildReportPdf } from '../src/pdf/report-pdf'
import configuration, { assertSafeConfig, parseDatabaseUrl } from '../src/config/configuration'

describe('Configuración', () => {
  it('DATABASE_URL se separa en sus partes (con clave codificada y SSL)', () => {
    assert.deepEqual(parseDatabaseUrl('postgres://soliver:p%40ss%3Aw@db.ejemplo.com:6543/soliver_db?sslmode=require'), {
      host: 'db.ejemplo.com', port: 6543, user: 'soliver', password: 'p@ss:w', name: 'soliver_db', ssl: true,
    })
    assert.equal(parseDatabaseUrl('postgresql://u:p@h/db')!.port, 5432)
    assert.equal(parseDatabaseUrl('postgresql://u:p@h/db')!.ssl, false)
    assert.equal(parseDatabaseUrl('mysql://u:p@h/db'), null)
    assert.equal(parseDatabaseUrl('no es una url'), null)
    assert.equal(parseDatabaseUrl(undefined), null)
  })
  it('la configuración usa DATABASE_URL con prioridad y valores por defecto seguros', () => {
    const keep = { ...process.env }
    try {
      delete process.env.DATABASE_URL
      process.env.DB_HOST = 'otro'
      assert.equal(configuration().db.host, 'otro')
      process.env.DATABASE_URL = 'postgres://a:b@desde-url:5433/x'
      const c = configuration()
      assert.deepEqual([c.db.host, c.db.port, c.db.user, c.db.name], ['desde-url', 5433, 'a', 'x'])
    } finally {
      for (const k of ['DATABASE_URL', 'DB_HOST']) delete process.env[k]
      Object.assign(process.env, keep)
    }
  })
  it('en producción se rechaza un JWT_SECRET inseguro', () => {
    const base = configuration()
    const prod = (secret: string) => ({ ...base, nodeEnv: 'production', jwt: { ...base.jwt, secret } })
    assert.throws(() => assertSafeConfig(prod('corto')), /JWT_SECRET/)
    assert.throws(() => assertSafeConfig(prod('cambia-este-secreto-por-uno-largo-y-aleatorio')), /JWT_SECRET/)
    assert.deepEqual(assertSafeConfig(prod('x'.repeat(40))).length >= 0, true)
    assert.doesNotThrow(() => assertSafeConfig({ ...base, nodeEnv: 'development' }))
  })
})

describe('Contraseñas: débil / intermedia / fuerte', () => {
  it('clasifica', () => {
    assert.equal(evaluatePassword('abc').level, 'debil')
    assert.equal(evaluatePassword('abcdefghijk').level, 'debil')
    assert.equal(evaluatePassword('Password#123').level, 'debil') // clave común
    assert.equal(evaluatePassword('Abcdef12').level, 'intermedio')
    assert.equal(evaluatePassword('Morenada#2026').level, 'fuerte')
    assert.equal(evaluatePassword('Fabricio#2026', 'fabricio').level, 'debil') // contiene el usuario
  })
  it('la política rechaza débiles y acepta el resto', () => {
    assert.notEqual(validateNewPassword('abc'), '')
    assert.equal(validateNewPassword('Abcdef12'), '')
    assert.notEqual(validateNewPassword('x'.repeat(65)), '')
  })
})

describe('Bloqueo por intentos (función pura)', () => {
  it('cuenta intentos y bloquea al tercero', () => {
    let st = registerFailure(null, 1000, 3, 60)
    assert.deepEqual([st.info.attemptsLeft, st.justLocked], [2, false])
    st = registerFailure(st.state, 2000, 3, 60)
    assert.equal(st.info.attemptsLeft, 1)
    st = registerFailure(st.state, 3000, 3, 60)
    assert.equal(st.justLocked, true)
    assert.deepEqual([st.info.locked, st.info.remainingSeconds], [true, 60])
  })
  it('el bloqueo vence y reinicia el contador', () => {
    const locked = registerFailure(registerFailure(registerFailure(null, 0, 3, 60).state, 0, 3, 60).state, 0, 3, 60).state
    assert.equal(lockInfo(locked, 59_000, 3).locked, true)
    assert.deepEqual(lockInfo(locked, 61_000, 3), { locked: false, remainingSeconds: 0, attemptsLeft: 3 })
    assert.equal(registerFailure(locked, 61_000, 3, 60).state.attempts, 1) // empieza de cero
  })
})

describe('Precios de alquiler y venta', () => {
  const c = { rentalPrice: 200, deposit: 320, salePrice: 1900, saleAvailable: true }
  it('alquiler: (alquiler + depósito) × cantidad; anticipo 50% del alquiler', () => {
    assert.deepEqual(calcOrder(c, 'Alquiler', 7), { unitPrice: 200, subtotal: 1400, deposit: 2240, total: 3640, advance: 700 })
  })
  it('venta: precio de venta × cantidad, sin depósito', () => {
    assert.deepEqual(calcOrder(c, 'Venta', 3), { unitPrice: 1900, subtotal: 5700, deposit: 0, total: 5700, advance: 2850 })
  })
  it('canBeSold exige venta marcada y precio MAYOR al de alquiler', () => {
    assert.equal(canBeSold(c), true)
    assert.equal(canBeSold({ ...c, salePrice: 200 }), false)
    assert.equal(canBeSold({ ...c, salePrice: 150 }), false)
    assert.equal(canBeSold({ ...c, saleAvailable: false }), false)
    assert.equal(canBeSold({ rentalPrice: 100, deposit: 0 }), false)
  })
  it('validateSalePrice', () => {
    assert.notEqual(validateSalePrice(0, 100), '')
    assert.notEqual(validateSalePrice(100, 100), '')
    assert.equal(validateSalePrice(101, 100), '')
  })
})

describe('Fechas, ids y nombres', () => {
  it('overlaps es estricto (terminar justo cuando otro empieza no choca)', () => {
    assert.equal(overlaps('2026-10-01T00:00:00', '2026-10-03T00:00:00', '2026-10-02T00:00:00', '2026-10-05T00:00:00'), true)
    assert.equal(overlaps('2026-10-01T00:00:00', '2026-10-03T00:00:00', '2026-10-03T00:00:00', '2026-10-05T00:00:00'), false)
  })
  it('hoursBetween trunca como date-fns', () => {
    assert.equal(hoursBetween('2026-10-02T13:59:00', '2026-10-02T10:00:00'), 3)
    assert.equal(hoursBetween('2026-10-02T09:00:00', '2026-10-02T10:00:00'), -1)
  })
  it('shiftNaiveIso mueve días sin tocar la hora', () => {
    assert.equal(shiftNaiveIso('2026-09-12T10:30:00', 3), '2026-09-15T10:30:00')
    assert.equal(shiftNaiveIso('2026-09-30T23:00:00', 1), '2026-10-01T23:00:00')
    assert.equal(shiftNaiveIso('2024-03-10', 5), '2024-03-15')
    assert.equal(daysBetweenKeys('2026-09-12', '2026-09-20'), 8)
  })
  it('ids y códigos correlativos', () => {
    assert.equal(nextNumber(['RES-001', 'RES-009', 'SOL-2026-00118']), 119)
    assert.equal(nextNumber([]), 1)
    assert.equal(makeId('TR', 13), 'TR-013')
    assert.equal(makeReservationCode('Venta', 2026, 7), 'VTA-2026-00007')
    assert.equal(makeReservationCode('Alquiler', 2026, 118), 'SOL-2026-00118')
  })
  it('maskName y normalizePhone', () => {
    assert.equal(maskName('María López Pérez'), 'María L.')
    assert.equal(maskName('Cher'), 'Cher')
    assert.equal(normalizePhone('+591 700-12345'), '70012345')
  })
  it('validadores de cliente', () => {
    assert.equal(validateFullName('María José Pérez'), '')
    assert.notEqual(validateFullName('Juan'), '')
    assert.equal(validatePhone('7001 2345'), '')
    assert.equal(validatePhone('+591 70012345'), '')
    assert.notEqual(validatePhone('12345'), '')
  })
})

describe('Multas de devolución', () => {
  it('Bs. 5 por bloque de 6 h y Bs. 80 por pieza', () => {
    assert.deepEqual(calculateReturnFee('2026-10-01T18:00:00', '2026-10-01T17:00:00', 0), { lateHours: 0, lateFee: 0, missingFee: 0, totalFee: 0 })
    assert.deepEqual(calculateReturnFee('2026-10-01T18:00:00', '2026-10-02T04:30:00', 1), { lateHours: 10, lateFee: 10, missingFee: 80, totalFee: 90 })
  })
  it('estado según lo ocurrido', () => {
    assert.equal(deriveCondition(1, '', 0), 'Incompleta')
    assert.equal(deriveCondition(0, 'rotura', 0), 'ConDanos')
    assert.equal(deriveCondition(0, '', 5), 'ConRetraso')
    assert.equal(deriveCondition(0, '', 0), 'Completa')
  })
})

describe('CAPTCHA', () => {
  it('código sin caracteres ambiguos y SVG con cada carácter', () => {
    for (let i = 0; i < 50; i++) assert.match(randomCaptchaCode(), /^[A-HJKMNP-Z2-9]{5}$/)
    const svg = captchaSvg('AB3CD')
    assert.ok(svg.startsWith('<svg'))
    assert.equal([...svg.matchAll(/>([A-Z2-9])<\/text>/g)].map((m) => m[1]).join(''), 'AB3CD')
    assert.equal(normalizeCaptchaAnswer(' ab 3cd '), 'AB3CD')
  })
})

describe('Panel de control (datos reales)', () => {
  const now = new Date('2026-11-20T15:00:00Z')
  const input = {
    costumes: [
      { id: 'A', name: 'Traje A', status: 'Disponible' },
      { id: 'B', name: 'Traje B', status: 'Reservado' },
      { id: 'C', name: 'Traje C', status: 'Danado' },
    ],
    allCostumes: [
      { id: 'A', name: 'Traje A' },
      { id: 'B', name: 'Traje B' },
      { id: 'C', name: 'Traje C' },
      { id: 'D', name: 'Traje eliminado' },
    ],
    pieces: [{ status: 'Disponible' }, { status: 'Extraviado' }],
    reservations: [
      { costumeId: 'A', status: 'Pendiente', createdAt: '2026-11-20T09:00:00' },
      { costumeId: 'A', status: 'Devuelta', createdAt: '2026-10-05T09:00:00' },
      { costumeId: 'D', status: 'Devuelta', createdAt: '2026-10-07T09:00:00' },
      { costumeId: 'D', status: 'Cancelada', createdAt: '2026-10-08T09:00:00' },
    ],
    rentals: [
      { status: 'Vencido', returnDueAt: '2026-11-18T18:00:00' },
      { status: 'EnAlquiler', returnDueAt: '2026-11-25T18:00:00' },
      { status: 'Devuelto', returnDueAt: '2026-11-10T18:00:00' },
    ],
    payments: [
      { amount: 500, status: 'Pagado', date: '2026-11-02T10:00:00' },
      { amount: 300, status: 'Parcial', date: '2026-10-10T10:00:00' },
      { amount: 999, status: 'Pendiente', date: '2026-11-03T10:00:00' },
    ],
  }
  const d = buildDashboard(input, now)
  const metric = (label: string) => d.metrics.find((m) => m.label === label)!

  it('indicadores', () => {
    assert.equal(metric('Reservas de hoy').value, 1)
    assert.equal(metric('Alquileres activos').value, 2)
    assert.equal(metric('Trajes disponibles').value, 1)
    assert.equal(metric('Trajes reservados').value, 1)
    assert.equal(metric('Devoluciones pendientes').value, 1) // solo el vencido; el devuelto no cuenta
    assert.equal(metric('Ingresos del período').value, 500) // solo pagos de noviembre, sin los pendientes
  })
  it('distribución, alertas y series', () => {
    assert.deepEqual(d.distribution.map((x) => [x.status, x.count]), [['Disponible', 1], ['Reservado', 1], ['Danado', 1]])
    assert.ok(d.alerts.some((a) => a.id === 'alert-overdue'))
    assert.ok(d.alerts.some((a) => a.id === 'alert-pieces'))
    assert.equal(d.reservationsByMonth.length, 6)
    assert.deepEqual(d.reservationsByMonth.slice(-2).map((p) => [p.label, p.value]), [['Oct', 3], ['Nov', 1]])
    assert.deepEqual(d.revenueByMonth.slice(-2).map((p) => [p.label, p.value]), [['Oct', 300], ['Nov', 500]])
  })
  it('trajes más reservados (ignora cancelaciones y nombra trajes eliminados)', () => {
    assert.deepEqual(d.topCostumes, [{ label: 'Traje A', value: 2 }, { label: 'Traje eliminado', value: 1 }])
  })
  it('sin alertas devuelve "todo en orden"', () => {
    const ok = buildDashboard({ ...input, pieces: [], rentals: [], reservations: [], costumes: [{ id: 'A', name: 'A', status: 'Disponible' }] }, now)
    assert.deepEqual(ok.alerts.map((a) => a.id), ['alert-ok'])
  })
  it('lastMonths devuelve 6 meses terminando en el actual', () => {
    assert.deepEqual(lastMonths(now).map((m) => m.key), ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'])
  })
  it('dayKey', () => assert.equal(dayKey(now), '2026-11-20'))

  it('el PDF del reporte es un PDF válido con los datos', () => {
    const bytes = buildReportPdf(d, { scenarioLabel: 'Datos en tiempo real', generatedBy: 'Administrador', generatedAt: now })
    const text = Buffer.from(bytes).toString('latin1')
    assert.ok(text.startsWith('%PDF-1.4'))
    assert.ok(text.trimEnd().endsWith('%%EOF'))
    assert.ok(text.includes('SOLIVER') && text.includes('Datos en tiempo real'))
    assert.ok(bytes.length > 3000)
  })
})
