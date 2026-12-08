// Pruebas del asistente virtual "Soli" con el catálogo REAL de ejemplo (12 trajes).
// Ejecutar:  npm run test:assistant
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { Reservation } from '@/types'
import { calcOrder } from '@/utils/pricing'
import { formatCurrency } from '@/utils/format'
import { CONTACT } from '@/config/business'
import { createAssistant, initialState, type AssistantReply, type AssistantTools, type ConversationState } from '@/assistant/engine'
import {
  findCategory, findCostumeByName, findCostumeCode, findDates, findMaxPrice, findMode, findQuantity,
  findReservationCode, findSize, norm, toRange,
} from '@/assistant/nlu'
import { catalogFixture } from './assistant.fixtures'

// "Hoy" para las pruebas: viernes 20 de noviembre de 2026.
const NOW = new Date(2026, 10, 20, 12, 0, 0)
const byId = (id: string) => catalogFixture.find((c) => c.id === id)!
const fmt = formatCurrency

const RESERVATIONS: Record<string, { reservation: Reservation; clientName: string }> = {
  'SOL-2026-00124': {
    clientName: 'Lucía F.',
    reservation: {
      id: 'RES-009', code: 'SOL-2026-00124', operation: 'Alquiler', costumeId: 'TR-003', clientId: 'CLI-001', size: 'M', quantity: 2, sizes: ['M', 'L'],
      startDate: '2026-12-10T10:00:00', endDate: '2026-12-12T18:00:00', status: 'Confirmada', rentalAmount: 700, depositAmount: 1000, advanceAmount: 350, totalAmount: 1700, depositStatus: 'Pendiente', createdAt: '2026-11-01T09:00:00',
    },
  },
  'VTA-2026-00130': {
    clientName: 'Mario P.',
    reservation: {
      id: 'RES-010', code: 'VTA-2026-00130', operation: 'Venta', costumeId: 'TR-005', clientId: 'CLI-002', size: 'S', quantity: 3, sizes: ['S', 'M', 'L'],
      startDate: '2026-11-18T10:00:00', endDate: '2026-11-18T10:00:00', status: 'Pendiente', rentalAmount: 0, saleAmount: 5700, depositAmount: 0, advanceAmount: 2850, totalAmount: 5700, depositStatus: 'Pendiente', createdAt: '2026-11-18T10:00:00',
    },
  },
}

/** Herramientas de prueba: catálogo real, y trajes "ocupados" en ciertas fechas. */
function makeTools(busy: Record<string, [string, string][]> = {}, over: Partial<AssistantTools> = {}): AssistantTools {
  return {
    getCatalog: async () => catalogFixture,
    getCostume: async (id) => byId(id),
    getPieces: async () => [
      { name: 'Sombrero', critical: true },
      { name: 'Camisa', critical: true },
      { name: 'Cascabeles', critical: false },
    ],
    checkAvailability: async (q) => ({ available: !(busy[q.costumeId] ?? []).some(([s, e]) => q.startDate.slice(0, 10) <= e && q.endDate.slice(0, 10) >= s) }),
    getReservation: async (code) => RESERVATIONS[code],
    ...over,
  }
}

/** Conversación: cada `say` conserva el estado, como el widget. */
function chat(tools: AssistantTools = makeTools()) {
  const bot = createAssistant(tools, () => NOW)
  let state: ConversationState = initialState()
  return {
    async say(msg: string): Promise<AssistantReply & { intent?: string; state: ConversationState }> {
      const r = await bot.reply(state, msg)
      state = r.state
      return { ...r.reply, intent: r.state.lastIntent, state }
    },
    get state() {
      return state
    },
  }
}

const names = (r: AssistantReply) => (r.cards ?? []).map((c) => c.name)
const ids = (r: AssistantReply) => (r.cards ?? []).map((c) => c.id)

describe('NLU: entidades', () => {
  it('normaliza tildes, signos y mayúsculas', () => {
    assert.equal(norm('¿Cuánto CUESTA el TR-003?'), 'cuanto cuesta el tr-003')
  })
  it('códigos de traje y de reserva', () => {
    assert.equal(findCostumeCode(norm('el tr 3')), 'TR-003')
    assert.equal(findCostumeCode(norm('TR-012 por favor')), 'TR-012')
    assert.equal(findCostumeCode(norm('hola')), null)
    assert.equal(findReservationCode(norm('mi código es sol-2026-00124')), 'SOL-2026-00124')
    assert.equal(findReservationCode(norm('VTA 2026 00130')), 'VTA-2026-00130')
    assert.equal(findReservationCode(norm('sol-2026')), null)
  })
  it('categorías (y "infantil" gana a "china supay")', () => {
    assert.equal(findCategory(norm('trajes de cholita')), 'Cholita')
    assert.equal(findCategory(norm('para mi hijo')), 'Infantil')
    assert.equal(findCategory(norm('un macho caporal')), 'Macho-Caporal')
    assert.equal(findCategory(norm('china supay')), 'China-Supay')
    assert.equal(findCategory(norm('traje de varón')), 'Varon-Tropa')
    assert.equal(findCategory(norm('china supay para niña')), 'Infantil')
    assert.equal(findCategory(norm('hola buenas')), null)
  })
  it('tallas', () => {
    assert.equal(findSize(norm('talla M')), 'M')
    assert.equal(findSize(norm('talla xl')), 'XL')
    assert.equal(findSize(norm('lo quiero en XXL')), 'XXL')
    assert.equal(findSize(norm('talla grande')), 'L')
    assert.equal(findSize(norm('tengo 7 trajes')), null)
  })
  it('precio máximo (sin confundirlo con cantidades)', () => {
    assert.equal(findMaxPrice(norm('menos de 250 bs')), 250)
    assert.equal(findMaxPrice(norm('hasta Bs. 300')), 300)
    assert.equal(findMaxPrice(norm('presupuesto de 500')), 500)
    assert.equal(findMaxPrice(norm('hasta 12 trajes')), null)
    assert.equal(findMaxPrice(norm('tengo 7 trajes')), null)
  })
  it('cantidad y modalidad', () => {
    assert.equal(findQuantity(norm('7 trajes')), 7)
    assert.equal(findQuantity(norm('para 12 bailarines')), 12)
    assert.equal(findQuantity(norm('dos trajes')), 2)
    assert.equal(findQuantity(norm('un traje')), 1)
    assert.equal(findQuantity(norm('talla 10')), null)
    assert.equal(findMode(norm('quiero comprar')), 'Venta')
    assert.equal(findMode(norm('quiero alquilar')), 'Alquiler')
    assert.equal(findMode(norm('comprar o alquilar')), null)
  })
  it('fechas en español', () => {
    const d = (s: string) => findDates(norm(s), NOW)
    assert.deepEqual(d('del 10 al 12 de diciembre'), ['2026-12-10', '2026-12-12'])
    assert.deepEqual(d('el 10/12'), ['2026-12-10'])
    assert.deepEqual(d('el 5 de enero'), ['2027-01-05']) // ya pasó este año → el próximo
    assert.deepEqual(d('2026-12-24'), ['2026-12-24'])
    assert.deepEqual(d('mañana'), ['2026-11-21'])
    assert.deepEqual(d('pasado mañana'), ['2026-11-22'])
    assert.deepEqual(d('hoy'), ['2026-11-20'])
    assert.deepEqual(d('este fin de semana'), ['2026-11-21', '2026-11-22'])
    assert.deepEqual(d('el sábado'), ['2026-11-21'])
    assert.deepEqual(d('en 5 días'), ['2026-11-25'])
    assert.deepEqual(d('del 28 de diciembre al 2 de enero'), ['2026-12-28', '2027-01-02'])
    assert.deepEqual(d('el 31 de abril'), []) // fecha inexistente
    assert.deepEqual(d('por la mañana'), []) // "mañana" como momento del día
    assert.deepEqual(d('SOL-2026-00123'), []) // los códigos no son fechas
    assert.deepEqual(d('quiero el TR-003 el 3 de marzo'), ['2027-03-03'])
    assert.deepEqual(toRange(['2026-12-12', '2026-12-10']), { start: '2026-12-10', end: '2026-12-12' })
    assert.deepEqual(toRange(['2026-12-10']), { start: '2026-12-10', end: '2026-12-10' })
    assert.equal(toRange([]), null)
  })
  it('nombre de un traje: solo si es claro; si hay empate no adivina', () => {
    assert.equal(findCostumeByName(norm('cuanto cuesta el cholita de gala'), catalogFixture)?.id, 'TR-007')
    assert.equal(findCostumeByName(norm('la china supay elegance'), catalogFixture)?.id, 'TR-005')
    assert.equal(findCostumeByName(norm('china elegance'), catalogFixture)?.id, 'TR-005')
    assert.equal(findCostumeByName(norm('china supay'), catalogFixture), null) // empate entre varias
    assert.equal(findCostumeByName(norm('hola'), catalogFixture), null)
  })
})

describe('Asistente: cortesía e identidad', () => {
  it('saluda, agradece, se despide y se identifica sin pretender ser humano', async () => {
    const c = chat()
    assert.equal((await c.say('hola')).intent, 'greeting')
    assert.equal((await c.say('gracias')).intent, 'thanks')
    assert.equal((await c.say('chau')).intent, 'bye')
    const who = await c.say('¿quién eres?')
    assert.equal(who.intent, 'identity')
    assert.match(who.text, /no soy una persona/)
    assert.equal((await c.say('ayuda')).intent, 'help')
  })
  it('un mensaje vacío muestra la ayuda', async () => {
    const bot = createAssistant(makeTools(), () => NOW)
    const r = await bot.reply(initialState(), '   ')
    assert.match(r.reply.text, /Esto es lo que puedo hacer/)
  })
})

describe('Asistente: búsqueda en el catálogo', () => {
  it('por categoría', async () => {
    const r = await chat().say('busco trajes de cholita')
    assert.equal(r.intent, 'catalog')
    assert.ok(r.cards!.length > 0)
    assert.ok(ids(r).every((id) => byId(id).category === 'Cholita'))
  })
  it('por talla y precio máximo (cumple todos los filtros)', async () => {
    const r = await chat().say('cholita talla M hasta 300 bs')
    for (const id of ids(r)) {
      const c = byId(id)
      assert.ok(c.category === 'Cholita' && c.availableSizes.includes('M') && c.rentalPrice <= 300, id)
    }
  })
  it('económicos: ordenados de menor a mayor precio de alquiler', async () => {
    const r = await chat().say('trajes económicos')
    const prices = ids(r).map((id) => byId(id).rentalPrice)
    assert.ok(prices.length > 1 && prices.every((p, i) => i === 0 || p >= prices[i - 1]), prices.join())
  })
  it('para niños devuelve solo infantiles', async () => {
    const r = await chat().say('quiero un traje para mi hijo')
    assert.ok(r.cards!.length > 0 && ids(r).every((id) => byId(id).category === 'Infantil'))
  })
  it('"china supay" es una categoría (no adivina un traje concreto)', async () => {
    const r = await chat().say('china supay')
    assert.equal(r.intent, 'catalog')
    assert.ok(ids(r).every((id) => byId(id).category === 'China-Supay'))
  })
  it('sin resultados lo dice y sugiere alternativas', async () => {
    const r = await chat().say('achachi talla xxl menos de 40 bs')
    assert.match(r.text, /No encontré/)
    assert.ok(r.chips!.length > 0)
  })
  it('solo disponibles', async () => {
    const r = await chat().say('trajes disponibles')
    assert.ok(r.cards!.length > 0 && ids(r).every((id) => byId(id).status === 'Disponible'))
  })
  it('muestra a lo sumo 4 y ofrece ver todo el catálogo', async () => {
    const r = await chat().say('muéstrame el catálogo')
    assert.ok(r.cards!.length <= 4)
    assert.ok(r.links!.some((l) => l.to === '/'))
  })
  it('refinamiento: "solo en venta" conserva la categoría de la búsqueda anterior', async () => {
    const c = chat()
    await c.say('trajes de cholita')
    const r = await c.say('solo en venta')
    assert.ok(r.cards!.length > 0)
    for (const id of ids(r)) assert.ok(byId(id).category === 'Cholita' && byId(id).saleAvailable, id)
  })
  it('refinamiento: "y en talla L" suma el filtro a la búsqueda anterior', async () => {
    const c = chat()
    await c.say('trajes infantiles')
    const r = await c.say('y en talla L')
    for (const id of ids(r)) assert.ok(byId(id).category === 'Infantil' && byId(id).availableSizes.includes('L'), id)
  })
  it('tarjetas con precio de alquiler y, si se vende, de compra', async () => {
    const r = await chat().say('trajes en venta')
    const sale = r.cards!.filter((c) => c.saleLine)
    assert.ok(sale.length === r.cards!.length)
    assert.match(r.cards![0].rentalLine, /^Alquiler Bs/)
  })
})

describe('Asistente: venta', () => {
  it('lista solo trajes con precio de venta mayor al de alquiler', async () => {
    const r = await chat().say('¿qué trajes puedo comprar?')
    assert.equal(r.intent, 'sale_info')
    assert.ok(r.cards!.length > 0)
    for (const id of ids(r)) assert.ok(byId(id).saleAvailable && byId(id).salePrice! > byId(id).rentalPrice, id)
    assert.match(r.text, /sin fechas ni depósito|no necesitas fechas ni depósito/)
  })
  it('respeta la categoría pedida', async () => {
    const r = await chat().say('quiero comprar un traje de cholita')
    assert.ok(r.cards!.length > 0 && ids(r).every((id) => byId(id).category === 'Cholita'))
  })
  it('un traje concreto: dice si se vende o es solo de alquiler', async () => {
    const yes = await chat().say('¿puedo comprar el TR-001?')
    assert.match(yes.text, new RegExp(fmt(byId('TR-001').salePrice!).replace(/\./g, '\\.')))
    const no = await chat().say('¿puedo comprar el TR-002?')
    assert.match(no.text, /solo de alquiler/)
  })
})

describe('Asistente: precios', () => {
  it('precio de un traje por código: alquiler, depósito y compra', async () => {
    const t = byId('TR-003')
    const r = await chat().say('¿cuánto cuesta el TR-003?')
    assert.equal(r.intent, 'price')
    assert.ok(r.text.includes(fmt(t.rentalPrice)) && r.text.includes(fmt(t.deposit)) && r.text.includes(fmt(t.salePrice!)), r.text)
  })
  it('por nombre', async () => {
    const r = await chat().say('cuánto cuesta el cholita de gala')
    assert.ok(r.text.includes('Cholita de Gala') && r.text.includes(fmt(byId('TR-007').rentalPrice)))
  })
  it('un traje solo de alquiler lo aclara', async () => {
    const r = await chat().say('precio del TR-002')
    assert.match(r.text, /solo de alquiler/)
  })
  it('sin traje pregunta cuál', async () => {
    const r = await chat().say('cuánto cuesta')
    assert.match(r.text, /¿De qué traje/)
  })
  it('recuerda el traje anterior ("¿y cuánto cuesta?")', async () => {
    const c = chat()
    await c.say('info del TR-003')
    const r = await c.say('y cuánto cuesta?')
    assert.equal(r.intent, 'price')
    assert.ok(r.text.includes(byId('TR-003').name))
  })
  it('entiende "el segundo" de la lista mostrada', async () => {
    const c = chat()
    const list = await c.say('trajes de cholita')
    const r = await c.say('cuánto cuesta el segundo')
    assert.ok(r.text.includes(byId(ids(list)[1]).name), r.text)
  })
})

describe('Asistente: cotización', () => {
  it('alquiler: (alquiler + depósito) × cantidad con los importes correctos', async () => {
    const t = calcOrder(byId('TR-001'), 'Alquiler', 7)
    const r = await chat().say('¿cuánto sale alquilar 7 trajes TR-001?')
    assert.equal(r.intent, 'quote')
    for (const v of [t.subtotal, t.deposit, t.total, t.advance]) assert.ok(r.text.includes(fmt(v)), `${fmt(v)} en: ${r.text}`)
    assert.doesNotMatch(r.text, /Comprar/) // pidió alquilar: no mezcla la compra
  })
  it('sin modalidad muestra alquiler y compra', async () => {
    const r = await chat().say('cuánto sale 3 trajes TR-005')
    const rent = calcOrder(byId('TR-005'), 'Alquiler', 3)
    const sale = calcOrder(byId('TR-005'), 'Venta', 3)
    assert.ok(r.text.includes(fmt(rent.total)) && r.text.includes(fmt(sale.total)) && /sin depósito/.test(r.text))
  })
  it('comprar un traje solo de alquiler: aclara y cotiza el alquiler', async () => {
    const r = await chat().say('cuánto sale comprar 2 trajes TR-002')
    assert.match(r.text, /solo de alquiler/)
    assert.ok(r.text.includes(fmt(calcOrder(byId('TR-002'), 'Alquiler', 2).total)))
  })
  it('conversación guiada: pide el traje, luego la cantidad y calcula', async () => {
    const c = chat()
    const a = await c.say('calcula el total')
    assert.match(a.text, /¿De qué traje/)
    const b = await c.say('TR-003')
    assert.match(b.text, /¿Cuántos trajes/)
    const r = await c.say('5')
    assert.equal(r.intent, 'quote')
    assert.ok(r.text.includes(fmt(calcOrder(byId('TR-003'), 'Alquiler', 5).total)))
    assert.equal(c.state.pending, undefined)
  })
  it('más de 20 trajes: deriva al equipo (límite por reserva)', async () => {
    const r = await chat().say('cuánto sale 30 trajes TR-001')
    assert.match(r.text, /hasta 20/)
    assert.ok(r.links!.some((l) => l.href === CONTACT.whatsapp))
  })
  it('usa el traje de la conversación', async () => {
    const c = chat()
    await c.say('info del TR-004')
    const r = await c.say('cuánto sale para 4 trajes')
    assert.ok(r.text.includes(byId('TR-004').name))
  })
})

describe('Asistente: disponibilidad', () => {
  it('con traje y fechas: disponible', async () => {
    const r = await chat().say('¿está libre el TR-003 del 10 al 12 de diciembre?')
    assert.equal(r.intent, 'availability')
    assert.match(r.text, /✅/)
    assert.ok(r.text.includes('10 de diciembre de 2026') && r.text.includes('12 de diciembre de 2026'))
  })
  it('sin fechas: informa el estado de hoy y las pide; luego completa', async () => {
    const c = chat()
    const a = await c.say('está disponible el TR-003')
    assert.match(a.text, /figura hoy/)
    assert.ok(c.state.pending)
    const b = await c.say('del 10 al 12 de diciembre')
    assert.match(b.text, /✅/)
    assert.equal(c.state.pending, undefined)
  })
  it('sin traje: pregunta cuál y luego responde', async () => {
    const c = chat()
    const a = await c.say('quiero ver la disponibilidad del 10 al 12 de diciembre')
    assert.match(a.text, /¿De qué traje/)
    const b = await c.say('el TR-004')
    assert.match(b.text, /✅|❌/)
  })
  it('ocupado: lo dice y propone alternativas libres de la misma categoría', async () => {
    const busy = { 'TR-003': [['2026-12-09', '2026-12-13']] as [string, string][] }
    const r = await chat(makeTools(busy)).say('disponibilidad del TR-003 del 10 al 12 de diciembre')
    assert.match(r.text, /❌/)
    assert.ok(r.cards!.length > 0)
    for (const id of ids(r)) assert.ok(id !== 'TR-003' && byId(id).category === 'Macho-Caporal', id)
  })
  it('si no hay alternativas libres, sugiere otras fechas', async () => {
    const range: [string, string][] = [['2026-12-01', '2026-12-31']]
    const busy = Object.fromEntries(catalogFixture.map((c) => [c.id, range]))
    const r = await chat(makeTools(busy)).say('TR-003 disponible del 10 al 12 de diciembre')
    assert.match(r.text, /❌/)
    assert.equal(r.cards, undefined)
    assert.match(r.text, /otras fechas/)
  })
  it('fechas pasadas', async () => {
    const r = await chat().say('TR-003 disponible el 2026-01-05')
    assert.match(r.text, /ya pasó/)
  })
  it('un solo día cuenta como alquiler de un día', async () => {
    const r = await chat().say('¿hay disponibilidad del TR-004 el 15 de diciembre?')
    assert.match(r.text, /el 15 de diciembre de 2026/)
  })
  it('para comprar no hacen falta fechas', async () => {
    const r = await chat().say('quiero comprar el TR-001, ¿está disponible?')
    assert.match(r.text, /no necesitas fechas/)
  })
})

describe('Asistente: consulta de reservas', () => {
  it('alquiler: estado, fechas e importes', async () => {
    const r = await chat().say('quiero ver mi reserva SOL-2026-00124')
    assert.equal(r.intent, 'reservation_status')
    for (const piece of ['Lucía F.', 'confirmada', '10 de diciembre de 2026', fmt(1700), fmt(1000), byId('TR-003').name]) assert.ok(r.text.includes(piece), piece)
    assert.ok(r.links!.some((l) => l.to === '/reserva/SOL-2026-00124'))
  })
  it('compra: sin fechas ni depósito', async () => {
    const r = await chat().say('VTA-2026-00130')
    assert.match(r.text, /Compra de 3/)
    assert.match(r.text, /Pedido del/)
    assert.ok(r.text.includes(fmt(5700)))
    assert.doesNotMatch(r.text, /depósito/)
  })
  it('código inexistente', async () => {
    const r = await chat().say('SOL-2026-99999')
    assert.match(r.text, /No encontré ninguna reserva/)
  })
})

describe('Asistente: preguntas frecuentes (respuestas del negocio)', () => {
  const ask = async (q: string) => (await chat().say(q)).text
  it('anticipación', async () => assert.match(await ask('¿con cuánta anticipación debo reservar?'), /7 días/))
  it('cambio de talla', async () => assert.match(await ask('qué pasa si el traje no me queda'), /cambio de talla/))
  it('depósito (genérico y de un traje)', async () => {
    assert.match(await ask('¿cómo se libera el depósito?'), /conjunto completo/)
    assert.ok((await ask('cuánto es el depósito del TR-003')).includes(fmt(byId('TR-003').deposit)))
  })
  it('pagos: anticipo 50 % y métodos', async () => {
    const t = await ask('¿qué métodos de pago aceptan?')
    assert.ok(/50 %/.test(t) && /efectivo/.test(t) && /QR/.test(t))
  })
  it('multas por retraso y piezas faltantes', async () => {
    const t = await ask('¿qué pasa si me retraso al devolver?')
    assert.ok(t.includes(fmt(5)) && t.includes(fmt(80)) && /6 horas/.test(t), t)
  })
  it('qué incluye un traje (usa las piezas reales)', async () => {
    const t = await ask('¿qué incluye el TR-001?')
    assert.ok(/Sombrero/.test(t) && /Cascabeles \(opcional\)/.test(t), t)
  })
  it('horarios, ubicación y contacto salen de los datos del negocio', async () => {
    assert.ok((await ask('¿cuál es el horario de atención?')).includes(CONTACT.hours))
    assert.ok((await ask('¿dónde están ubicados?')).includes(CONTACT.address))
    const contact = await chat().say('quiero su whatsapp')
    assert.ok(contact.text.includes(CONTACT.phone) && contact.links!.some((l) => l.href === CONTACT.whatsapp))
  })
  it('cómo reservar: explica los pasos', async () => {
    const r = await chat().say('¿cómo reservo?')
    assert.equal(r.intent, 'how_to')
    assert.ok(/1\./.test(r.text) && /anticipo/.test(r.text) && /Mi reserva/.test(r.text))
  })
})

describe('Asistente: honestidad y seguridad', () => {
  it('no inventa políticas que el negocio no definió (cancelaciones, envíos, descuentos, facturas)', async () => {
    for (const q of ['¿puedo cancelar mi reserva?', '¿hacen envíos a Cochabamba?', '¿tienen descuentos?', '¿dan factura?']) {
      const r = await chat().say(q)
      assert.equal(r.intent, 'unknown_policy', q)
      assert.match(r.text, /no tengo información confirmada/, q)
      assert.ok(r.links!.some((l) => l.href === CONTACT.whatsapp), q)
    }
  })
  it('temas ajenos: pide aclaración (no "no encontré trajes"), y al segundo intento ofrece contacto humano', async () => {
    const c = chat()
    const a = await c.say('quién ganó el partido de ayer')
    assert.equal(a.intent, 'fallback')
    assert.doesNotMatch(a.text, /No encontré trajes/)
    assert.doesNotMatch(a.text, /atención personal/)
    const b = await c.say('asdfgh qwerty')
    assert.equal(b.intent, 'fallback')
    assert.match(b.text, /atención personal/)
    assert.ok(b.links!.some((l) => l.href === CONTACT.whatsapp))
  })
  it('nunca devuelve el texto del usuario como HTML', async () => {
    const r = await chat().say('<script>alert(1)</script> trajes de cholita')
    assert.doesNotMatch(JSON.stringify(r), /<script>/)
  })
  it('limita la longitud del mensaje (300 caracteres) sin fallar', async () => {
    const r = await chat().say('hola '.repeat(500))
    assert.ok(r.text.length > 0)
  })
  it('si una herramienta falla, responde con un mensaje amable y el contacto', async () => {
    const c = chat(makeTools({}, { checkAvailability: async () => { throw new Error('API caída') } }))
    const r = await c.say('TR-003 disponible del 10 al 12 de diciembre')
    assert.match(r.text, /Tuve un problema/)
    assert.ok(r.links!.some((l) => l.href === CONTACT.whatsapp))
    // y la conversación sigue funcionando
    assert.equal((await c.say('hola')).intent, 'greeting')
  })
  it('un saludo no cancela datos: "hola" durante una pregunta pendiente se responde', async () => {
    const c = chat()
    await c.say('calcula el total')
    const r = await c.say('hola')
    assert.equal(r.intent, 'greeting')
  })
})
