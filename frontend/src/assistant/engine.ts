// Motor del asistente virtual "Soli". Es un AGENTE basado en reglas con herramientas:
//   1) entiende la frase (nlu.ts), 2) decide la intención, 3) usa herramientas con datos REALES
//   (catálogo, piezas, disponibilidad, reservas) y 4) responde recordando el contexto.
// No usa servicios externos ni claves de IA: funciona igual con el backend o con los datos de ejemplo.
// Es PURO (sin React ni Vite) para poder probarlo.
import type { Costume, CostumeCategory, Reservation } from '@/types'
import { CATEGORY_LABELS } from '@/types'
import { calcOrder, canBeSold } from '@/utils/pricing'
import { formatCurrency } from '@/utils/format'
import { CONTACT, FAQS, LATE_FEE_PER_6H_BLOCK, MISSING_PIECE_FEE } from '@/config/business'
import {
  findCategory,
  findCostumeByName,
  findCostumeCode,
  findDates,
  findMaxPrice,
  findMode,
  findOrdinal,
  findQuantity,
  findReservationCode,
  findSize,
  formatDateEs,
  keywords,
  norm,
  refersToPrevious,
  textHasWord,
  toRange,
  tokens,
  wantsCheap,
  ymd,
  type Mode,
} from './nlu'

// ------------------------------------------------------------------ tipos
export interface AssistantTools {
  /** Trajes activos del catálogo. */
  getCatalog(): Promise<Costume[]>
  /** Un traje por id (incluso eliminado, para nombrar reservas antiguas). */
  getCostume(id: string): Promise<Costume | undefined>
  getPieces(costumeId: string): Promise<{ name: string; critical: boolean }[]>
  checkAvailability(q: { costumeId: string; startDate: string; endDate: string }): Promise<{ available: boolean }>
  getReservation(code: string): Promise<{ reservation: Reservation; clientName: string } | undefined>
}

export type Intent =
  | 'greeting' | 'thanks' | 'bye' | 'help' | 'identity' | 'reservation_status' | 'faq' | 'unknown_policy'
  | 'quote' | 'availability' | 'price' | 'sale_info' | 'how_to' | 'catalog' | 'costume_info' | 'fallback'

export interface Filters {
  category?: CostumeCategory
  size?: string
  maxPrice?: number
  saleOnly?: boolean
  cheap?: boolean
  onlyAvailable?: boolean
  words?: string[]
}

type Pending =
  | { kind: 'availability'; costumeId?: string; start?: string; end?: string }
  | { kind: 'quote'; costumeId?: string; quantity?: number; mode?: Mode }

export interface ConversationState {
  turns: number
  fallbacks: number
  lastCostumeId?: string
  lastResultIds?: string[]
  lastIntent?: Intent
  lastFilters?: Filters
  pending?: Pending
}

export const initialState = (): ConversationState => ({ turns: 0, fallbacks: 0 })

export interface CostumeCardData {
  id: string
  name: string
  categoryLabel: string
  rentalLine: string
  saleLine?: string
  sizes: string
  image: string
  to: string
  status: string
}

export interface ReplyLink {
  label: string
  /** Ruta interna (React Router). */
  to?: string
  /** Enlace externo. */
  href?: string
}

export interface AssistantReply {
  text: string
  cards?: CostumeCardData[]
  chips?: string[]
  links?: ReplyLink[]
}

// ------------------------------------------------------------------ reglas de intención
const R = {
  greeting: /^(hola|holi|holis|buenas|buenos dias|buen dia|buenas tardes|buenas noches|hey|saludos|que tal|hello)\b/,
  thanks: /\b(gracias|muchas gracias|te agradezco|genial|perfecto|excelente|buenisimo)\b/,
  bye: /\b(chau|chao|adios|hasta luego|nos vemos|hasta pronto)\b/,
  help: /\b(ayuda|ayudame|ayudarme|que (puedes|sabes|haces)|en que (me )?(puedes|ayudas)|opciones|menu|que mas puedes)\b/,
  identity: /\b(quien eres|como te llamas|tu nombre|eres (un )?(robot|bot|humano|persona|ia)|con quien hablo)\b/,
  unknown: /\b(cancel\w*|envio\w*|enviar|delivery|domicilio|descuento\w*|promocion\w*|oferta\w*|factura\w*|personaliz\w*|a medida|bordar|mayorista|por mayor|reembolso\w*)\b/,
  price: /\b(cuanto (cuesta|cuestan|vale|valen|es|esta|cobran)|precio\w*|valor|costo\w*|tarifa\w*|a cuanto)\b/,
  quote: /\b(cuanto (sale|saldria|seria|costaria|pagaria|pagar|me sale|tendria que pagar)|total|presupuesto|cotiza\w*|calcul\w*)\b/,
  availability: /\b(disponibilidad|disponible|libre|libres|ocupad\w*|reservar|reservarl[oa]|apartar|separar|hay stock)\b/,
  sale: /\b(comprar|compra|comprarl[oa]s?|venta|vender|vend\w+|adquirir)\b/,
  howto: /\b(como (reservo|alquilo|compro|hago|puedo (reservar|alquilar|comprar))|pasos|proceso|que debo hacer|como funciona|como se (reserva|alquila|compra))\b/,
  search: /\b(busco|buscar|quiero|quisiera|necesito|muestr\w*|recomiend\w*|tienen|catalogo|modelos?|opciones|ver|mostrar|que trajes|hay)\b/,
  onlyAvailable: /\bdisponibles\b/,
}

const FAQ_TOPICS: { id: string; re: RegExp }[] = [
  { id: 'anticipacion', re: /\b(anticipacion|cuantos dias antes|con cuanto tiempo|cuando (debo|tengo que) reservar)\b/ },
  { id: 'talla', re: /\b(no me (queda|sirve|entra)|cambio de talla|cambiar (la )?talla|no es mi talla|guia de tallas|que talla)\b/ },
  { id: 'deposito', re: /\b(deposito|garantia)\b/ },
  { id: 'pago', re: /\b(metodos? de pago|como (pago|se paga|puedo pagar)|formas? de pago|efectivo|transferencia|anticipo|adelanto)\b/ },
  { id: 'multas', re: /\b(multa\w*|retraso\w*|atras\w*|devolucion\w*|devolver\w*|extravi\w*|perdi|danad\w*|roto|rompo)\b/ },
  { id: 'incluye', re: /\b(que (incluye|trae|viene|lleva)|piezas?|componentes|contenido)\b/ },
  { id: 'horarios', re: /\b(horario\w*|atienden|abren|abierto|cierran|a que hora)\b/ },
  { id: 'ubicacion', re: /\b(ubicacion|direccion|donde (estan|queda|se encuentra|puedo ir)|como llegar|taller|tienda)\b/ },
  { id: 'contacto', re: /\b(contacto|telefono|celular|whatsapp|llamar|correo|email|instagram|tiktok|redes)\b/ },
]

// ------------------------------------------------------------------ utilidades de texto
const fmt = formatCurrency
const LIMIT_QTY = 20

const STATUS_RESERVATION: Record<string, string> = {
  Pendiente: 'pendiente de confirmación',
  Confirmada: 'confirmada',
  Preparando: 'en preparación',
  Entregada: 'entregada',
  EnAlquiler: 'en alquiler',
  Devuelta: 'devuelta',
  Cancelada: 'cancelada',
}
const STATUS_COSTUME: Record<string, string> = {
  Disponible: 'Disponible',
  Reservado: 'Reservado',
  Alquilado: 'Alquilado',
  Limpieza: 'En limpieza',
  Reparacion: 'En reparación',
  Danado: 'Dañado',
  Extraviado: 'Extraviado',
}

const contactLinks = (): ReplyLink[] => [{ label: 'Escribir por WhatsApp', href: CONTACT.whatsapp }]
const contactLine = () => `WhatsApp o llamada al ${CONTACT.phone}, correo ${CONTACT.email} (${CONTACT.hours}).`

export function toCard(c: Costume): CostumeCardData {
  return {
    id: c.id,
    name: c.name,
    categoryLabel: CATEGORY_LABELS[c.category],
    rentalLine: `Alquiler ${fmt(c.rentalPrice)}`,
    ...(canBeSold(c) ? { saleLine: `Compra ${fmt(c.salePrice ?? 0)}` } : {}),
    sizes: c.availableSizes.join(' · '),
    image: c.images[0]?.url ?? '',
    to: `/trajes/${c.id}`,
    status: STATUS_COSTUME[c.status] ?? c.status,
  }
}

const detailLink = (c: Costume): ReplyLink => ({ label: `Ver ${c.name}`, to: `/trajes/${c.id}` })

function describeFilters(f: Filters): string {
  const parts: string[] = []
  if (f.category) parts.push(CATEGORY_LABELS[f.category])
  if (f.size) parts.push(`talla ${f.size}`)
  if (f.maxPrice) parts.push(`hasta ${fmt(f.maxPrice)}`)
  if (f.saleOnly) parts.push('en venta')
  if (f.onlyAvailable) parts.push('disponibles')
  if (f.words?.length) parts.push(`«${f.words.join(' ')}»`)
  return parts.join(', ')
}

const hasFilters = (f: Filters) => !!(f.category || f.size || f.maxPrice || f.saleOnly || f.cheap || f.onlyAvailable || f.words?.length)

// ------------------------------------------------------------------ agente
export function createAssistant(tools: AssistantTools, now: () => Date = () => new Date()) {
  let cache: { at: number; data: Costume[] } | null = null
  const catalog = async (): Promise<Costume[]> => {
    if (cache && Date.now() - cache.at < 120_000) return cache.data
    const data = await tools.getCatalog()
    cache = { at: Date.now(), data }
    return data
  }

  function greeting(): AssistantReply {
    return {
      text:
        '¡Hola! Soy Soli, el asistente virtual de SOLIVER. Puedo ayudarte a elegir un traje, consultar precios, ver la disponibilidad por fechas, ' +
        'calcular el total de tu pedido y revisar el estado de tu reserva. ¿Qué necesitas?',
      chips: ['Ver trajes en venta', 'Trajes para niños', '¿Cómo reservo?', 'Consultar mi reserva'],
    }
  }

  const help = (): AssistantReply => ({
    text:
      'Esto es lo que puedo hacer por ti:\n' +
      '• Buscar trajes: «cholita talla M hasta 250 Bs», «trajes infantiles», «algo económico».\n' +
      '• Precios: «¿cuánto cuesta el TR-003?».\n' +
      '• Disponibilidad: «¿está libre el TR-003 del 10 al 12 de diciembre?».\n' +
      '• Totales: «¿cuánto sale alquilar 7 trajes TR-001?».\n' +
      '• Tu reserva: escribe tu código (ej. SOL-2026-00124).\n' +
      '• Dudas: depósito, pagos, devolución y multas, horarios y ubicación.',
    chips: ['Ver trajes en venta', 'Trajes económicos', '¿Cómo reservo?'],
  })

  // ---- manejadores --------------------------------------------------------------------------------
  function hCatalog(all: Costume[], f: Filters, st: ConversationState): { reply: AssistantReply; patch: Partial<ConversationState> } {
    let list = all.filter((c) => {
      if (f.category && c.category !== f.category) return false
      if (f.size && !c.availableSizes.includes(f.size)) return false
      if (f.saleOnly && !canBeSold(c)) return false
      if (f.onlyAvailable && c.status !== 'Disponible') return false
      if (f.maxPrice && (f.saleOnly ? (c.salePrice ?? Infinity) : c.rentalPrice) > f.maxPrice) return false
      return true
    })
    const words = f.words ?? []
    const hay = (c: Costume) => norm(`${c.name} ${c.description} ${CATEGORY_LABELS[c.category]} ${c.code}`)
    const score = (c: Costume) => words.filter((w) => textHasWord(hay(c), w)).length
    if (words.length) list = list.filter((c) => score(c) > 0)
    list.sort((a, b) =>
      f.cheap
        ? a.rentalPrice - b.rentalPrice
        : score(b) - score(a) || Number(!!b.featured) - Number(!!a.featured) || a.code.localeCompare(b.code),
    )

    if (list.length === 0) {
      return {
        reply: {
          text: `No encontré trajes${hasFilters(f) ? ` con esas características (${describeFilters(f)})` : ''}. Puedes probar con otra categoría, talla o precio.`,
          chips: ['Ver trajes en venta', 'Trajes económicos', 'Trajes para niños'],
          links: [{ label: 'Ver el catálogo completo', to: '/' }],
        },
        patch: { lastFilters: f, lastResultIds: [] },
      }
    }
    const shown = list.slice(0, 4)
    const more = list.length > shown.length
    const desc = describeFilters(f)
    const head = `Encontré ${list.length} traje${list.length === 1 ? '' : 's'}${desc ? ` (${desc})` : ''}${f.cheap ? ', ordenados del más económico' : ''}.`
    return {
      reply: {
        text: more ? `${head} Te muestro ${shown.length}; puedes ver todos en el catálogo.` : head,
        cards: shown.map(toCard),
        chips: shown.length === 1 ? ['¿Cuánto cuesta?', 'Ver disponibilidad', 'Calcular total'] : ['Solo en venta', 'Más baratos', 'Talla L'],
        ...(more ? { links: [{ label: 'Ver el catálogo completo', to: '/' }] } : {}),
      },
      patch: { lastFilters: f, lastResultIds: shown.map((c) => c.id), lastCostumeId: shown.length === 1 ? shown[0].id : st.lastCostumeId },
    }
  }

  function hPrice(c: Costume): AssistantReply {
    const sale = canBeSold(c)
    return {
      text:
        `${c.name} (${c.code}):\n` +
        `• Alquiler: ${fmt(c.rentalPrice)} por traje + depósito de garantía ${fmt(c.deposit)} (se libera al devolver el conjunto completo).\n` +
        (sale ? `• Compra: ${fmt(c.salePrice ?? 0)} por traje, sin depósito ni fechas.` : '• Este traje es solo de alquiler (no está a la venta).') +
        '\nSi me dices cuántos trajes necesitas, calculo el total.',
      links: [detailLink(c)],
      chips: ['Calcular total', 'Ver disponibilidad'],
    }
  }

  function hSaleList(all: Costume[], f: Filters): { reply: AssistantReply; ids: string[] } {
    const list = all.filter((c) => canBeSold(c) && (!f.category || c.category === f.category))
    const shown = list.slice(0, 4)
    return {
      reply: {
        text:
          'Además de alquilar, algunos trajes se pueden comprar: no necesitas fechas ni depósito y el precio de venta es distinto al de alquiler. ' +
          (list.length ? `Hay ${list.length} a la venta${list.length > shown.length ? ` (te muestro ${shown.length})` : ''}:` : 'Por ahora no hay trajes a la venta con ese criterio.'),
        cards: shown.map(toCard),
        chips: ['Calcular una compra', '¿Cómo reservo?'],
        links: [{ label: 'Ver el catálogo completo', to: '/' }],
      },
      ids: shown.map((c) => c.id),
    }
  }

  async function hAvailability(all: Costume[], c: Costume, range: { start: string; end: string }): Promise<AssistantReply> {
    const t = now()
    const today = ymd(new Date(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())))
    if (range.start < today) {
      return { text: `Esa fecha (${formatDateEs(range.start)}) ya pasó. Dime una fecha futura, por ejemplo «del 10 al 12 de diciembre».` }
    }
    const when = range.start === range.end ? `el ${formatDateEs(range.start)}` : `del ${formatDateEs(range.start)} al ${formatDateEs(range.end)}`
    const res = await tools.checkAvailability({ costumeId: c.id, startDate: `${range.start}T00:00:00`, endDate: `${range.end}T23:59:59` })
    if (res.available) {
      return {
        text: `✅ ${c.name} está disponible ${when}. Para reservarlo elige el traje, la talla de cada unidad y esas fechas; el anticipo es el 50 % del alquiler.`,
        links: [{ label: `Reservar ${c.name}`, to: `/trajes/${c.id}` }],
        chips: ['Calcular total', 'Ver otro traje'],
      }
    }
    // No disponible: se buscan alternativas de la misma categoría libres en esas fechas.
    const others = all.filter((o) => o.id !== c.id && o.category === c.category).slice(0, 5)
    const checks = await Promise.all(
      others.map(async (o) => ((await tools.checkAvailability({ costumeId: o.id, startDate: `${range.start}T00:00:00`, endDate: `${range.end}T23:59:59` })).available ? o : null)),
    )
    const free = checks.filter((o): o is Costume => o !== null).slice(0, 3)
    return {
      text:
        `❌ ${c.name} no está disponible ${when}.` +
        (free.length ? ` Pero estos trajes de ${CATEGORY_LABELS[c.category]} sí están libres en esas fechas:` : ' Prueba con otras fechas u otro traje.'),
      ...(free.length ? { cards: free.map(toCard) } : {}),
      chips: ['Probar otras fechas', 'Ver trajes en venta'],
    }
  }

  function hQuote(c: Costume, qty: number, mode: Mode | null): AssistantReply {
    const lines: string[] = []
    const sizes = qty > 1 ? ' Cada traje puede llevar su propia talla.' : ''
    if (mode === 'Venta' && !canBeSold(c)) lines.push(`${c.name} es solo de alquiler (no está a la venta). Este es el cálculo de alquiler:`)
    if (mode !== 'Venta' || !canBeSold(c)) {
      const t = calcOrder(c, 'Alquiler', qty)
      lines.push(
        `Alquilar ${qty} × ${c.name}: alquiler ${fmt(t.subtotal)} + depósito ${fmt(t.deposit)} = ${fmt(t.total)}. ` +
          `Para confirmar se paga un anticipo de ${fmt(t.advance)} (50 % del alquiler); el depósito se libera al devolver el conjunto completo.`,
      )
    }
    if (canBeSold(c) && mode !== 'Alquiler') {
      const t = calcOrder(c, 'Venta', qty)
      lines.push(`Comprar ${qty} × ${c.name}: ${fmt(t.total)} en total (sin depósito ni fechas). Anticipo: ${fmt(t.advance)} (50 % del total).`)
    }
    return { text: lines.join('\n') + sizes, links: [detailLink(c)], chips: ['Ver disponibilidad', 'Ver otro traje'] }
  }

  async function hReservation(code: string): Promise<AssistantReply> {
    const view = await tools.getReservation(code)
    if (!view) {
      return {
        text: `No encontré ninguna reserva o compra con el código ${code}. Revisa que esté completo (ej. SOL-2026-00124 o VTA-2026-00124).`,
        links: [{ label: 'Consultar mi reserva', to: '/mi-reserva' }],
      }
    }
    const r = view.reservation
    const costume = await tools.getCostume(r.costumeId)
    const isSale = r.operation === 'Venta'
    const qty = r.quantity ?? 1
    const what = `${isSale ? 'Compra' : 'Alquiler'} de ${qty} × ${costume?.name ?? 'traje'}`
    const day = (iso: string) => formatDateEs(iso.slice(0, 10))
    const when = isSale ? `Pedido del ${day(r.startDate)}.` : `Del ${day(r.startDate)} al ${day(r.endDate)}.`
    const money = isSale
      ? `Total ${fmt(r.totalAmount)} (anticipo ${fmt(r.advanceAmount)}).`
      : `Total ${fmt(r.totalAmount)}: alquiler ${fmt(r.rentalAmount)} + depósito ${fmt(r.depositAmount)} (anticipo ${fmt(r.advanceAmount)}).`
    return {
      text: `Reserva ${r.code}${view.clientName ? ` a nombre de ${view.clientName}` : ''}: está ${STATUS_RESERVATION[r.status] ?? r.status}.\n${what}. ${when}\n${money}`,
      links: [{ label: 'Ver el comprobante', to: `/reserva/${r.code}` }],
    }
  }

  async function hFaq(id: string, c: Costume | null): Promise<AssistantReply> {
    switch (id) {
      case 'anticipacion':
        return { text: FAQS[0].a, chips: ['Ver disponibilidad', '¿Cómo reservo?'] }
      case 'talla':
        return { text: FAQS[1].a + (c ? ` ${c.name} se ofrece en tallas ${c.availableSizes.join(', ')}.` : '') }
      case 'deposito':
        return {
          text:
            FAQS[2].a +
            (c ? ` En ${c.name} el depósito es de ${fmt(c.deposit)} por traje.` : ' El monto es por traje y se ve en el detalle de cada uno.') +
            ' Si compras el traje, no hay depósito.',
        }
      case 'pago':
        return {
          text:
            'Para confirmar una reserva o compra se paga un anticipo del 50 % (del alquiler, o del total si compras). ' +
            'Los métodos disponibles son efectivo, transferencia y QR. El depósito de garantía aplica solo al alquiler.',
        }
      case 'multas':
        return {
          text:
            `Si devuelves el traje con retraso se cobran ${fmt(LATE_FEE_PER_6H_BLOCK)} por cada bloque de 6 horas, y ${fmt(MISSING_PIECE_FEE)} por cada pieza faltante. ` +
            'El depósito se libera al devolver el conjunto completo y en buen estado, dentro del plazo acordado.',
        }
      case 'incluye': {
        if (!c) return { text: 'Cada traje es un conjunto de piezas que varía según el modelo. Dime cuál te interesa (nombre o código) y te las detallo.' }
        const pieces = await tools.getPieces(c.id)
        return {
          text: pieces.length
            ? `${c.name} incluye: ${pieces.map((p) => p.name + (p.critical ? '' : ' (opcional)')).join(', ')}.`
            : `No tengo registradas las piezas de ${c.name}. Consúltalo con el equipo.`,
          links: [detailLink(c)],
        }
      }
      case 'horarios':
        return { text: `Atendemos ${CONTACT.hours}. En época de entradas y convites el horario se extiende.`, links: [{ label: 'Ver ubicación y contacto', to: '/sobre-nosotros' }] }
      case 'ubicacion':
        return {
          text: `Estamos en ${CONTACT.address}. Atendemos ${CONTACT.hours}.`,
          links: [{ label: 'Abrir en el mapa', href: CONTACT.mapsUrl }, { label: 'Ver ubicación y contacto', to: '/sobre-nosotros' }],
        }
      default:
        return { text: `Puedes contactarnos por ${contactLine()}`, links: contactLinks() }
    }
  }

  // ---- entrada principal ---------------------------------------------------------------------------
  async function reply(state: ConversationState, input: string): Promise<{ state: ConversationState; reply: AssistantReply }> {
    const text = input.trim().slice(0, 300)
    const base: ConversationState = { ...state, turns: state.turns + 1 }
    if (!text) return { state: base, reply: help() }
    try {
      return await handle(base, text)
    } catch {
      return {
        state: base,
        reply: { text: `Tuve un problema para consultar la información. Inténtalo de nuevo en unos minutos o escríbenos: ${contactLine()}`, links: contactLinks() },
      }
    }
  }

  async function handle(st: ConversationState, text: string): Promise<{ state: ConversationState; reply: AssistantReply }> {
    const n = norm(text)
    const all = await catalog()
    const toks = tokens(n)
    const today = now()

    // ---- entidades
    const resCode = findReservationCode(n)
    const code = findCostumeCode(n)
    let costume: Costume | null = code ? all.find((c) => c.code === code) ?? null : findCostumeByName(n, all)
    const explicit = !!costume || !!code
    const ordinal = findOrdinal(n)
    if (!costume && ordinal !== null && st.lastResultIds?.length) {
      const id = ordinal === -1 ? st.lastResultIds[st.lastResultIds.length - 1] : st.lastResultIds[ordinal]
      costume = all.find((c) => c.id === id) ?? null
    }
    const previous = st.lastCostumeId ? all.find((c) => c.id === st.lastCostumeId) ?? null : null
    const dates = findDates(n, today)
    const range = toRange(dates)
    const category = findCategory(n)
    const size = findSize(n)
    const maxPrice = findMaxPrice(n)
    const cheap = wantsCheap(n)
    const mode = findMode(n)
    let qty = findQuantity(n)
    const words = keywords(n)

    const done = (reply: AssistantReply, patch: Partial<ConversationState>, intent: Intent) => ({
      state: { ...st, ...patch, lastIntent: intent, fallbacks: intent === 'fallback' ? st.fallbacks + 1 : 0 } as ConversationState,
      reply,
    })
    const setPending = (p: Pending | undefined) => ({ pending: p })

    function fallback() {
      const again = st.fallbacks >= 1
      return done(
        {
          text:
            'No estoy seguro de haberte entendido. Puedo buscar trajes, decirte precios, ver la disponibilidad por fechas, calcular totales y consultar tu reserva.' +
            (again ? ` Si prefieres atención personal: ${contactLine()}` : ''),
          chips: ['Ver trajes en venta', 'Trajes para niños', '¿Cómo reservo?'],
          ...(again ? { links: contactLinks() } : {}),
        },
        {},
        'fallback',
      )
    }

    async function runAvailability(c: Costume | null, r: { start: string; end: string } | null, m: Mode | null) {
      if (!c) {
        return done(
          { text: '¿De qué traje quieres consultar la disponibilidad? Dime su nombre o código (ej. TR-003).', chips: all.slice(0, 3).map((x) => x.name) },
          setPending({ kind: 'availability', start: r?.start, end: r?.end }),
          'availability',
        )
      }
      if (m === 'Venta' && canBeSold(c)) {
        return done(
          { text: `Para comprar ${c.name} no necesitas fechas: cuesta ${fmt(c.salePrice ?? 0)} por traje, sin depósito. ¿Quieres que calcule el total para varias unidades?`, links: [detailLink(c)], chips: ['Calcular total'] },
          { lastCostumeId: c.id, ...setPending(undefined) },
          'availability',
        )
      }
      if (!r) {
        return done(
          {
            text: `${c.name} figura hoy como «${STATUS_COSTUME[c.status] ?? c.status}». Para saber si está libre en tus fechas, dime cuándo lo necesitas, por ejemplo «del 10 al 12 de diciembre».`,
            chips: ['Este fin de semana', 'Mañana'],
          },
          { lastCostumeId: c.id, ...setPending({ kind: 'availability', costumeId: c.id }) },
          'availability',
        )
      }
      return done(await hAvailability(all, c, r), { lastCostumeId: c.id, ...setPending(undefined) }, 'availability')
    }

    async function runQuote(c: Costume | null, q: number | null, m: Mode | null) {
      if (!c) {
        return done(
          { text: '¿De qué traje quieres el total? Dime su nombre o código (ej. TR-003).', chips: all.slice(0, 3).map((x) => x.name) },
          setPending({ kind: 'quote', quantity: q ?? undefined, mode: m ?? undefined }),
          'quote',
        )
      }
      if (q === null) {
        return done(
          { text: `¿Cuántos trajes de ${c.name} necesitas?`, chips: ['1', '2', '5', '10'] },
          { lastCostumeId: c.id, ...setPending({ kind: 'quote', costumeId: c.id, mode: m ?? undefined }) },
          'quote',
        )
      }
      if (q > LIMIT_QTY) {
        return done(
          { text: `Por reserva puedo calcular hasta ${LIMIT_QTY} trajes. Para pedidos más grandes, escríbenos: ${contactLine()}`, links: contactLinks() },
          { lastCostumeId: c.id, ...setPending(undefined) },
          'quote',
        )
      }
      return done(hQuote(c, q, m), { lastCostumeId: c.id, ...setPending(undefined) }, 'quote')
    }

    // ---- continuación de una pregunta pendiente (faltaban datos)
    const pending = st.pending
    if (pending) {
      const bareNumber = /^\d{1,2}$/.test(n) ? parseInt(n, 10) : null
      if (pending.kind === 'quote' && bareNumber !== null && qty === null) qty = bareNumber
      const givesSlot = explicit || costume !== null || !!range || qty !== null || mode !== null || refersToPrevious(n)
      const strong = R.greeting.test(n) || R.bye.test(n) || R.thanks.test(n) || resCode
      if (givesSlot && !strong) {
        const c = costume ?? all.find((x) => x.id === pending.costumeId) ?? (refersToPrevious(n) ? previous : null)
        if (pending.kind === 'availability') {
          const r = range ?? (pending.start && pending.end ? { start: pending.start, end: pending.end } : null)
          return await runAvailability(c, r, mode)
        }
        return await runQuote(c, qty ?? pending.quantity ?? null, mode ?? pending.mode ?? null)
      }
    }

    // ---- clasificación
    const anyEntity = explicit || !!category || !!size || !!maxPrice || !!range || qty !== null
    const faq = FAQ_TOPICS.find((t) => t.re.test(n))
    const wantsPrice = R.price.test(n)
    const wantsQuote = R.quote.test(n)

    if (resCode) return done(await hReservation(resCode), setPending(undefined), 'reservation_status')
    if (R.greeting.test(n) && toks.length <= 4 && !anyEntity) return done(greeting(), setPending(undefined), 'greeting')
    if (R.bye.test(n) && toks.length <= 5) return done({ text: '¡Hasta pronto! Cuando quieras elegir tu traje, aquí estaré.' }, setPending(undefined), 'bye')
    if (R.thanks.test(n) && toks.length <= 6 && !anyEntity) return done({ text: '¡Con gusto! Si necesitas algo más, aquí estoy.', chips: ['Ver trajes en venta', '¿Cómo reservo?'] }, {}, 'thanks')
    if (R.identity.test(n)) {
      return done(
        { text: `Soy Soli, el asistente virtual de SOLIVER. Respondo con la información real del catálogo y de las reservas; no soy una persona. Si prefieres atención humana: ${contactLine()}`, links: contactLinks() },
        {},
        'identity',
      )
    }
    if (R.help.test(n) && !anyEntity) return done(help(), {}, 'help')
    if (R.unknown.test(n)) {
      return done(
        {
          text: `Sobre eso no tengo información confirmada y prefiero no inventarla. Lo mejor es consultarlo con el equipo: ${contactLine()}`,
          links: contactLinks(),
          chips: ['Ver trajes en venta', '¿Cómo reservo?'],
        },
        setPending(undefined),
        'unknown_policy',
      )
    }

    // dudas generales (si no es una pregunta concreta de precio/total/disponibilidad de un traje)
    if (faq && !(explicit && (wantsPrice || wantsQuote || R.availability.test(n))) && !(wantsQuote && qty !== null)) {
      const target = costume ?? (refersToPrevious(n) ? previous : null)
      return done(await hFaq(faq.id, target), { ...(target ? { lastCostumeId: target.id } : {}), ...setPending(undefined) }, 'faq')
    }

    if (wantsQuote || (wantsPrice && qty !== null && qty > 1)) return await runQuote(costume ?? previous, qty, mode)

    if (R.howto.test(n) && !explicit && !range) {
      return done(
        {
          text:
            'Reservar o comprar es muy simple:\n' +
            '1. Elige el traje en el catálogo y la talla de cada unidad.\n' +
            '2. Si es alquiler, indica las fechas y revisamos la disponibilidad (la compra no necesita fechas).\n' +
            '3. Completa tus datos de contacto.\n' +
            '4. Revisa el resumen y paga el anticipo: 50 % del alquiler (o del total si compras).\n' +
            'Al final recibes un código (SOL-… o VTA-…) para consultar tu reserva en «Mi reserva». No necesitas crear una cuenta.',
          chips: ['Ver trajes en venta', 'Consultar disponibilidad', 'Calcular un total'],
          links: [{ label: 'Ir al catálogo', to: '/' }],
        },
        {},
        'how_to',
      )
    }

    if (R.availability.test(n) || (range && (costume || previous))) return await runAvailability(costume ?? previous, range, mode)

    if (wantsPrice) {
      const c = costume ?? previous
      if (c) return done(hPrice(c), { lastCostumeId: c.id }, 'price')
      return done(
        { text: '¿De qué traje quieres saber el precio? Dime su nombre o código (ej. TR-003), o pídeme una búsqueda: «trajes económicos».', chips: all.slice(0, 3).map((x) => x.name) },
        {},
        'price',
      )
    }

    if (R.sale.test(n) && mode === 'Venta') {
      if (costume) {
        const c = costume
        return done(
          canBeSold(c)
            ? { text: `Sí, ${c.name} se puede comprar: ${fmt(c.salePrice ?? 0)} por traje, sin depósito ni fechas (alquilarlo cuesta ${fmt(c.rentalPrice)}).`, links: [detailLink(c)], chips: ['Calcular total'] }
            : { text: `${c.name} es solo de alquiler (${fmt(c.rentalPrice)} por traje); no está a la venta. Te muestro los que sí se pueden comprar.`, chips: ['Ver trajes en venta'] },
          { lastCostumeId: c.id },
          'sale_info',
        )
      }
      // «Solo en venta» justo después de una búsqueda conserva la categoría anterior.
      const carry = (st.lastIntent === 'catalog' || st.lastIntent === 'sale_info') && toks.length <= 4 ? st.lastFilters?.category : undefined
      const cat = category ?? carry
      const r = hSaleList(all, { category: cat })
      return done(r.reply, { lastResultIds: r.ids, lastFilters: { ...(cat ? { category: cat } : {}), saleOnly: true } }, 'sale_info')
    }

    // Un traje identificado por su nombre o código, sin otros criterios → su ficha (no una búsqueda).
    const structured = !!(category || size || maxPrice || cheap || mode === 'Venta' || R.onlyAvailable.test(n))
    if (costume && !structured) {
      const c = costume
      return done(
        {
          text: `${c.name} (${CATEGORY_LABELS[c.category]}): ${c.description} Tallas: ${c.availableSizes.join(', ')}. Hoy figura como «${STATUS_COSTUME[c.status] ?? c.status}».`,
          cards: [toCard(c)],
          chips: ['¿Cuánto cuesta?', 'Ver disponibilidad', 'Calcular total'],
        },
        { lastCostumeId: c.id },
        'costume_info',
      )
    }

    // búsqueda en el catálogo (también refinamientos: «y más baratos», «solo talla L»)
    const f: Filters = {
      ...(category ? { category } : {}),
      ...(size ? { size } : {}),
      ...(maxPrice ? { maxPrice } : {}),
      ...(mode === 'Venta' ? { saleOnly: true } : {}),
      ...(cheap ? { cheap: true } : {}),
      ...(R.onlyAvailable.test(n) ? { onlyAvailable: true } : {}),
      ...(words.length ? { words } : {}),
    }
    if (hasFilters(f) || R.search.test(n)) {
      const refine = st.lastFilters && st.lastIntent === 'catalog' && toks.length <= 6 && !R.search.test(n)
      const merged: Filters = refine ? { ...st.lastFilters, ...f } : f
      const r = hCatalog(all, merged, st)
      // Texto libre sin relación con trajes («quién ganó el partido»): mejor pedir aclaración que decir «no encontré».
      const onlyWords = !!merged.words?.length && !category && !size && !maxPrice && !cheap && mode === null && !R.search.test(n)
      if (onlyWords && (r.patch.lastResultIds ?? []).length === 0) return fallback()
      return done(r.reply, { ...r.patch, ...setPending(undefined) }, 'catalog')
    }

    return fallback()
  }

  return { greeting, reply }
}
