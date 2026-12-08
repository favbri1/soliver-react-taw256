import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isValidImageUrl } from '../src/costumes/costumes.service'
import { seeded, status } from './helpers/world'

const base = {
  name: 'Caporal de prueba',
  category: 'Varon-Tropa' as const,
  rentalPrice: 200,
  deposit: 300,
  availableSizes: ['M', 'L'],
  images: [{ url: 'capo1.png', alt: 'foto' }],
}

describe('Catálogo de trajes', () => {
  it('lista los 12 trajes de ejemplo con el contrato del frontend (incluye pieceIds)', async () => {
    const w = await seeded()
    const all = await w.costumes.list()
    assert.equal(all.length, 12)
    const tr1 = all.find((c) => c.id === 'TR-001')!
    assert.equal(tr1.pieceIds.length, 6)
    assert.equal(tr1.deletedAt, null)
    assert.ok(tr1.images[0].url.endsWith('.png'))
  })

  it('SOLO algunos trajes se venden y su precio de venta es SIEMPRE mayor al de alquiler', async () => {
    const w = await seeded()
    const sale = (await w.costumes.list({ saleOnly: true })).map((c) => c.id)
    assert.deepEqual(sale, ['TR-001', 'TR-003', 'TR-004', 'TR-005', 'TR-007', 'TR-012'])
    for (const c of await w.costumes.list()) if (c.saleAvailable) assert.ok(c.salePrice! > c.rentalPrice, c.id)
    const rentalOnly = (await w.costumes.list()).filter((c) => !c.saleAvailable)
    assert.ok(rentalOnly.length === 6 && rentalOnly.every((c) => c.salePrice === undefined))
  })

  it('filtros: búsqueda, categoría, talla y precio', async () => {
    const w = await seeded()
    assert.ok((await w.costumes.list({ search: 'cholita' })).every((c) => /cholita/i.test(c.name)))
    assert.ok((await w.costumes.list({ category: 'Infantil' })).every((c) => c.category === 'Infantil'))
    assert.ok((await w.costumes.list({ size: 'XL' })).every((c) => c.availableSizes.includes('XL')))
    assert.ok((await w.costumes.list({ maxPrice: 200 })).every((c) => c.rentalPrice <= 200))
    const avail = await w.costumes.list({ onlyAvailable: true })
    assert.ok(avail.length > 0 && avail.every((c) => c.status === 'Disponible'))
    // La búsqueda también mira la descripción.
    const byDesc = await w.costumes.list({ search: 'bordado' })
    assert.ok(byDesc.length > 0)
  })

  it('crear SOLO ALQUILER: no guarda precio de venta aunque se envíe', async () => {
    const w = await seeded()
    const c = await w.costumes.create({ ...base, saleAvailable: false, salePrice: 999 })
    assert.equal(c.id, 'TR-013')
    assert.deepEqual([c.saleAvailable, c.salePrice], [false, undefined])
  })

  it('crear ALQUILER Y VENTA: exige precio de venta MAYOR al de alquiler', async () => {
    const w = await seeded()
    for (const salePrice of [undefined, 0, 150, 200]) {
      const r = await status(w.costumes.create({ ...base, saleAvailable: true, salePrice }))
      assert.deepEqual([r.status, r.body.field], [400, 'salePrice'], String(salePrice))
    }
    const ok = await w.costumes.create({ ...base, saleAvailable: true, salePrice: 1500 })
    assert.deepEqual([ok.saleAvailable, ok.salePrice], [true, 1500])
    assert.ok((await w.costumes.list({ saleOnly: true })).some((c) => c.id === ok.id))
  })

  it('editar: pasar a solo alquiler limpia el precio de venta; otros cambios conservan la venta', async () => {
    const w = await seeded()
    const c = await w.costumes.create({ ...base, saleAvailable: true, salePrice: 1500 })
    const renamed = await w.costumes.update(c.id, { name: 'Otro nombre' })
    assert.deepEqual([renamed.saleAvailable, renamed.salePrice], [true, 1500])
    const off = await w.costumes.update(c.id, { saleAvailable: false })
    assert.deepEqual([off.saleAvailable, off.salePrice], [false, undefined])
    // Subir el alquiler por encima de la venta debe rechazarse.
    const on = await w.costumes.update(c.id, { saleAvailable: true, salePrice: 1000 })
    const bad = await status(w.costumes.update(on.id, { rentalPrice: 1000 }))
    assert.equal(bad.body.field, 'salePrice')
  })

  it('ELIMINACIÓN LÓGICA: desaparece del catálogo pero el registro se conserva', async () => {
    const w = await seeded()
    assert.deepEqual(await w.costumes.remove('TR-002'), { ok: true })
    assert.equal((await w.costumes.list()).some((c) => c.id === 'TR-002'), false)
    assert.equal((await status(w.costumes.findById('TR-002'))).status, 404)
    // Pero el historial puede seguir nombrándolo.
    const kept = await w.costumes.findById('TR-002', true)
    assert.ok(kept.deletedAt)
    assert.equal(w.r.costumes.rows.length, 12) // NO se borró de la tabla
    assert.equal((await w.costumes.listAll()).length, 12)
    assert.equal((await w.costumes.list()).length, 11)
    // El código no se reutiliza.
    assert.equal((await w.costumes.create(base)).id, 'TR-013')
    assert.equal((await status(w.costumes.remove('TR-999'))).status, 404)
  })

  it('imágenes: acepta URL, base64 y archivos del catálogo; rechaza el resto', async () => {
    assert.ok(isValidImageUrl('https://picsum.photos/seed/x/600/800'))
    assert.ok(isValidImageUrl('data:image/png;base64,iVBORw0KGgo='))
    assert.ok(isValidImageUrl('capoimp.png'))
    for (const bad of ['javascript:alert(1)', 'blob:http://x/abc', '../../etc/passwd', 'file:///x.png', 'data:text/html;base64,PHNjcmlwdD4=']) assert.equal(isValidImageUrl(bad), false, bad)
    const w = await seeded()
    const r = await status(w.costumes.create({ ...base, images: [{ url: 'javascript:alert(1)', alt: 'x' }] }))
    assert.equal(r.body.field, 'images')
  })
})

describe('Inventario', () => {
  it('distribución cuenta solo trajes activos y piezas por traje', async () => {
    const w = await seeded()
    const inv = await import('../src/inventory/inventory.service')
    const svc = new inv.InventoryService(w.r.costumes as any, w.r.pieces as any)
    const total = (await svc.distribution()).reduce((a, d) => a + d.count, 0)
    assert.equal(total, 12)
    await w.costumes.remove('TR-001')
    assert.equal((await svc.distribution()).reduce((a, d) => a + d.count, 0), 11)
    assert.equal((await svc.piecesByCostume('TR-001')).length, 6)
    const p = await svc.setPieceStatus('PIE-TR-001-01', 'Danado')
    assert.equal(p.status, 'Danado')
    assert.equal((await status(svc.setPieceStatus('PIE-TR-001-01', 'Inventado'))).status, 400)
    assert.equal((await status(svc.setPieceStatus('NOPE', 'Danado'))).status, 404)
  })
})
