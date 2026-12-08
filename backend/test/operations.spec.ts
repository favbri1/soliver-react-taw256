import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { seeded, status, type World } from './helpers/world'

const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
const client = { name: 'Lucía Fernández Rojas', phone: '7123 4567', email: 'lucia@mail.com' }
const rent = (w: World, over: Record<string, unknown> = {}) =>
  w.reservations.create({
    costumeId: 'TR-002',
    quantity: 2,
    sizes: ['M', 'L'],
    startDate: `${future(40)}T10:00:00`,
    endDate: `${future(42)}T18:00:00`,
    client,
    ...over,
  } as any)

describe('Reservas de ALQUILER', () => {
  it('crea la reserva y el servidor calcula los importes: (alquiler + depósito) × cantidad', async () => {
    const w = await seeded()
    const costume = (await w.costumes.findById('TR-002'))
    const r = await rent(w)
    assert.match(r.code, /^SOL-\d{4}-\d{5}$/)
    assert.equal(r.operation, 'Alquiler')
    assert.deepEqual([r.rentalAmount, r.depositAmount, r.totalAmount, r.advanceAmount], [costume.rentalPrice * 2, costume.deposit * 2, (costume.rentalPrice + costume.deposit) * 2, costume.rentalPrice])
    assert.equal(r.saleAmount, null)
    assert.deepEqual([r.status, r.quantity, r.sizes], ['Pendiente', 2, ['M', 'L']])
  })

  it('guarda al cliente (antes se descartaba) y lo reutiliza si el teléfono coincide', async () => {
    const w = await seeded()
    const before = w.r.clients.rows.length
    const a = await rent(w)
    assert.equal(w.r.clients.rows.length, before + 1)
    const stored = w.r.clients.rows.find((c) => c.id === a.clientId)!
    assert.deepEqual([stored.name, stored.status, stored.totalRentals], ['Lucía Fernández Rojas', 'Nuevo', 1])
    const b = await rent(w, { costumeId: 'TR-006', client: { ...client, phone: '+591 71234567', name: 'Lucía Fernández Rojas' }, startDate: `${future(60)}T10:00:00`, endDate: `${future(61)}T18:00:00` })
    assert.equal(b.clientId, a.clientId)
    assert.equal(w.r.clients.rows.find((c) => c.id === a.clientId)!.totalRentals, 2)
  })

  it('rechaza tallas incorrectas, cantidad inconsistente y datos de cliente inválidos', async () => {
    const w = await seeded()
    assert.equal((await status(rent(w, { sizes: ['M'] }))).body.field, 'sizes')
    assert.equal((await status(rent(w, { sizes: ['M', 'XXL'] }))).body.field, 'sizes')
    assert.equal((await status(rent(w, { client: { ...client, name: 'Lucía' } }))).body.field, 'client')
    assert.equal((await status(rent(w, { client: { ...client, phone: '123' } }))).body.field, 'client')
    assert.equal((await status(rent(w, { client: { ...client, email: 'sin-arroba' } }))).body.field, 'client')
    assert.equal((await status(rent(w, { costumeId: 'TR-999' }))).status, 404)
    assert.equal((await status(rent(w, { startDate: undefined }))).body.field, 'startDate')
  })

  it('rechaza fechas pasadas o invertidas', async () => {
    const w = await seeded()
    assert.equal((await status(rent(w, { startDate: '2020-01-01T10:00:00', endDate: '2020-01-02T10:00:00' }))).body.field, 'startDate')
    assert.equal((await status(rent(w, { startDate: `${future(50)}T10:00:00`, endDate: `${future(48)}T10:00:00` }))).body.field, 'endDate')
  })

  it('disponibilidad: las fechas ocupadas se rechazan; otras fechas y otros trajes funcionan', async () => {
    const w = await seeded()
    const first = await rent(w)
    const clash = await status(rent(w, { startDate: `${future(41)}T10:00:00`, endDate: `${future(43)}T18:00:00` }))
    assert.deepEqual([clash.status, clash.body.code], [400, 'NOT_AVAILABLE'])
    const av = await w.reservations.checkAvailability('TR-002', `${future(40)}T00:00:00`, `${future(42)}T23:59:59`)
    assert.deepEqual([av.available, av.conflicts.length], [false, 1])
    assert.deepEqual(Object.keys(av.conflicts[0]).sort(), ['endDate', 'startDate']) // no expone códigos ni clientes
    assert.equal((await w.reservations.checkAvailability('TR-002', `${future(80)}T00:00:00`, `${future(81)}T00:00:00`)).available, true)
    assert.equal((await w.reservations.checkAvailability('TR-006', `${future(40)}T00:00:00`, `${future(42)}T23:59:59`)).available, true)
    // Una reserva cancelada libera las fechas.
    await w.reservations.setStatus(first.id, 'Cancelada')
    assert.equal((await w.reservations.checkAvailability('TR-002', `${future(40)}T00:00:00`, `${future(42)}T23:59:59`)).available, true)
  })
})

describe('Compras (venta)', () => {
  const buy = (w: World, over: Record<string, unknown> = {}) =>
    w.reservations.create({ costumeId: 'TR-005', operation: 'Venta', quantity: 3, sizes: ['S', 'M', 'L'], client, ...over } as any)

  it('compra: precio de venta × cantidad, SIN depósito, código VTA-, sin fechas de alquiler', async () => {
    const w = await seeded()
    const c = await w.costumes.findById('TR-005')
    const r = await buy(w)
    assert.match(r.code, /^VTA-\d{4}-\d{5}$/)
    assert.equal(r.operation, 'Venta')
    assert.deepEqual([r.saleAmount, r.rentalAmount, r.depositAmount, r.totalAmount, r.advanceAmount], [c.salePrice! * 3, 0, 0, c.salePrice! * 3, Math.round((c.salePrice! * 3) / 2)])
    assert.equal(r.startDate, r.endDate)
  })

  it('NO se puede comprar un traje que es solo de alquiler', async () => {
    const w = await seeded()
    const r = await status(buy(w, { costumeId: 'TR-002', sizes: ['M', 'M', 'M'] }))
    assert.deepEqual([r.status, r.body.field], [400, 'operation'])
  })

  it('la compra NO bloquea la disponibilidad ni aparece en el calendario de alquileres, y no suma alquileres al cliente', async () => {
    const w = await seeded()
    const sale = await buy(w)
    const rentalOk = await rent(w, { costumeId: 'TR-005', sizes: ['M', 'M'] })
    assert.equal(rentalOk.operation, 'Alquiler')
    const calendar = await w.reservations.byCostume('TR-005')
    assert.ok(calendar.some((x) => x.id === rentalOk.id) && !calendar.some((x) => x.id === sale.id))
    assert.ok((await w.reservations.list()).some((x) => x.id === sale.id)) // pero sí figura en Reservas
    assert.equal(w.r.clients.rows.find((c) => c.id === sale.clientId)!.totalRentals, 1) // solo el alquiler
  })

  it('los códigos correlativos no se repiten', async () => {
    const w = await seeded()
    const codes = new Set<string>()
    for (let i = 0; i < 5; i++) codes.add((await buy(w, { quantity: 1, sizes: ['M'] })).code)
    assert.equal(codes.size, 5)
  })
})

describe('Consulta pública por código', () => {
  it('devuelve la reserva con el nombre ABREVIADO (sin teléfono ni correo)', async () => {
    const w = await seeded()
    const r = await rent(w)
    const view = await w.reservations.publicView(r.code.toLowerCase())
    assert.equal(view.reservation.id, r.id)
    assert.equal(view.clientName, 'Lucía F.')
    assert.equal(JSON.stringify(view).includes('7123'), false)
    assert.equal(JSON.stringify(view).includes('lucia@mail.com'), false)
    assert.equal((await status(w.reservations.publicView('SOL-0000-00000'))).status, 404)
  })
})

describe('Devoluciones, pagos y alquileres', () => {
  it('registrar devolución: calcula multas, cierra el alquiler y la reserva, y marca piezas faltantes', async () => {
    const w = await seeded()
    const rental = (await w.rentals.list()).find((r) => r.status !== 'Devuelto')!
    const piece = (await w.r.pieces.find({ where: { costumeId: rental.costumeId } }))[0]
        const late = new Date(Date.parse(`${rental.returnDueAt}Z`) + 13 * 3_600_000).toISOString().slice(0, 19)
    const rec = await w.returns.create({ rentalId: rental.id, returnedAt: late, missingPieceIds: [piece.id], damageNotes: '' })
    assert.deepEqual([rec.lateHours, rec.lateFee, rec.missingFee, rec.totalFee, rec.condition], [13, 15, 80, 95, 'Incompleta'])
    assert.equal((await w.rentals.findById(rental.id)).status, 'Devuelto')
    assert.equal(w.r.reservations.rows.find((r) => r.id === rental.reservationId)!.status, 'Devuelta')
    assert.equal(w.r.pieces.rows.find((p) => p.id === piece.id)!.status, 'Extraviado')
    assert.equal((await status(w.returns.create({ rentalId: rental.id }))).status, 409) // ya devuelto
  })

  it('rechaza piezas de otro traje y alquileres inexistentes', async () => {
    const w = await seeded()
    const rental = (await w.rentals.list()).find((r) => r.status !== 'Devuelto')!
    const foreign = w.r.pieces.rows.find((p) => p.costumeId !== rental.costumeId)!
    assert.equal((await status(w.returns.create({ rentalId: rental.id, missingPieceIds: [foreign.id] }))).body.field, 'missingPieceIds')
    assert.equal((await status(w.returns.create({ rentalId: 'ALQ-999' }))).status, 404)
  })

  it('pagos: hereda el cliente de la reserva y valida que exista', async () => {
    const w = await seeded()
    const r = await rent(w)
    const p = await w.payments.create({ reservationId: r.id, concept: 'Anticipo', amount: 150, method: 'QR' })
    assert.deepEqual([p.clientId, p.status, p.code.startsWith('PAG-')], [r.clientId, 'Pagado', true])
    assert.equal((await status(w.payments.create({ reservationId: 'RES-999', concept: 'x', amount: 1, method: 'QR' }))).status, 404)
  })
})

describe('Datos iniciales y reportes', () => {
  it('los datos de ejemplo se desplazan a "hoy" y hay historial de 5 meses', async () => {
    const now = new Date('2027-03-15T12:00:00Z')
    const w = await seeded({}, now)
    assert.equal(w.r.reservations.rows.length, 8 + 8 + 11 + 13 + 16 + 19)
    assert.equal(w.r.costumes.rows.length, 12)
    // Las reservas de ejemplo quedaron alrededor de la fecha simulada (no en 2026).
    const recent = w.r.reservations.rows.filter((r) => r.createdAt.startsWith('2027-03'))
    assert.ok(recent.length > 0)
    const stats = await w.reports.dashboard(now)
    assert.equal(stats.reservationsByMonth.length, 6)
    assert.ok(stats.reservationsByMonth.slice(0, 5).every((p) => p.value >= 8), JSON.stringify(stats.reservationsByMonth))
    assert.ok(stats.revenueByMonth.slice(0, 5).every((p) => p.value > 0))
    assert.ok(stats.topCostumes.length === 5 && stats.topCostumes[0].value >= stats.topCostumes[4].value)
  })

  it('es determinista e idempotente: no vuelve a cargar si ya hay datos', async () => {
    const now = new Date('2027-03-15T12:00:00Z')
    const a = await seeded({}, now)
    const b = await seeded({}, now)
    assert.deepEqual(a.r.reservations.rows.map((r) => [r.costumeId, r.startDate]), b.r.reservations.rows.map((r) => [r.costumeId, r.startDate]))
    const n = a.r.costumes.rows.length
    await a.seed.seedDemoData(now)
    await a.seed.seedUsers()
    assert.equal(a.r.costumes.rows.length, n)
    assert.equal(a.r.users.rows.length, 2)
  })

  it('SEED_DEMO_DATA=false no carga trajes (solo usuarios)', async () => {
    const w = (await import('./helpers/world')).makeWorld({ 'seed.demoData': false })
    await w.seed.onApplicationBootstrap()
    assert.equal(w.r.users.rows.length, 2)
    assert.equal(w.r.costumes.rows.length, 0)
  })

  it('el reporte PDF se genera con datos reales', async () => {
    const w = await seeded()
    const pdf = await w.reports.pdf('Administrador SOLIVER')
    assert.ok(Buffer.isBuffer(pdf))
    assert.equal(pdf.subarray(0, 8).toString(), '%PDF-1.4')
    assert.ok(pdf.length > 3000)
  })
})
