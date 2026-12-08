// Comprensión de lenguaje natural (español) del asistente. Es PURO: sin red, sin React ni Vite.
// Extrae de una frase: categoría, talla, precio máximo, cantidad, modalidad, fechas y códigos.
import type { Costume, CostumeCategory } from '@/types'

/** Minúsculas, sin tildes ni signos; conserva letras, números, "/" y "-". */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9/\-\s$]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export const tokens = (n: string): string[] => (n ? n.split(' ') : [])

const STOP = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'para', 'con', 'y', 'o', 'en', 'por', 'a', 'al',
  'que', 'es', 'se', 'lo', 'me', 'mi', 'tu', 'su', 'si', 'no', 'mas', 'muy', 'ya', 'hay', 'esta', 'este', 'ese', 'esa',
  'quiero', 'quisiera', 'necesito', 'busco', 'tienen', 'tiene', 'puedo', 'podria', 'como', 'cual', 'cuales', 'cuanto',
  'cuesta', 'precio', 'traje', 'trajes', 'ver', 'muestrame', 'mostrar', 'dame', 'hola', 'favor', 'por favor', 'algo',
  'todos', 'todas', 'tipo', 'modelo', 'modelos', 'disponible', 'disponibles', 'talla', 'bs', 'bolivianos', 'menos',
  'hasta', 'maximo', 'comprar', 'alquilar', 'venta', 'alquiler', 'reservar',
  'quien', 'quienes', 'donde', 'cuando', 'porque', 'info', 'informacion', 'detalle', 'detalles', 'datos', 'sobre', 'acerca', 'dime', 'digame', 'saber',
])

// ---------------------------------------------------------------- códigos
export function findCostumeCode(n: string): string | null {
  const m = n.match(/\btr[- ]?(\d{1,3})\b/)
  return m ? `TR-${m[1].padStart(3, '0')}` : null
}

export function findReservationCode(n: string): string | null {
  const m = n.match(/\b(sol|vta)[- ]?(\d{4})[- ]?(\d{5})\b/)
  return m ? `${m[1].toUpperCase()}-${m[2]}-${m[3]}` : null
}

/** Quita códigos del texto para que sus números no se confundan con fechas, precios o cantidades. */
export function stripCodes(n: string): string {
  return n.replace(/\b(sol|vta)[- ]?\d{4}[- ]?\d{5}\b/g, ' ').replace(/\btr[- ]?\d{1,3}\b/g, ' ')
}

// ---------------------------------------------------------------- categoría, talla, modalidad
const CATEGORY_WORDS: [CostumeCategory, RegExp][] = [
  ['Infantil', /\b(infantil(es)?|ninos?|ninas?|chiquit[oa]s?|peque(no|na)s?|kids|mini|hij[oa]s?)\b/],
  ['Macho-Caporal', /\b(macho caporal|caporal macho|machos?)\b/],
  ['Varon-Tropa', /\b(varon(es)?|tropa|hombres?|caballeros?)\b/],
  ['China-Supay', /\b(china supay|chinas?|supay|damas?|mujeres?)\b/],
  ['Cholita', /\b(cholit[ao]s?|chol[ao]s?|pacenas?|pollera)\b/],
  ['Achachi', /\b(achachis?|abuel[oa]s?)\b/],
]

export function findCategory(n: string): CostumeCategory | null {
  for (const [cat, re] of CATEGORY_WORDS) if (re.test(n)) return cat
  return null
}

export function findSize(n: string): string | null {
  const m = n.match(/\b(?:talla|tamano|size)\s*(xxl|xl|xs|s|m|l)\b/) ?? n.match(/\b(xxl|xl)\b/)
  if (m) return m[1].toUpperCase()
  if (/\btalla (grande|large)\b/.test(n)) return 'L'
  if (/\btalla (mediana|media|medium)\b/.test(n)) return 'M'
  if (/\btalla (pequena|chica|small)\b/.test(n)) return 'S'
  return null
}

export type Mode = 'Alquiler' | 'Venta'
export function findMode(n: string): Mode | null {
  const sale = /\b(compra|comprar|comprarl[oa]s?|comprarme|venta|vender|vendes|vendan|adquirir|quedarme|propios?)\b/.test(n)
  const rent = /\b(alquil\w*|rentar|renta|prestad[oa]s?)\b/.test(n)
  if (sale && !rent) return 'Venta'
  if (rent && !sale) return 'Alquiler'
  return null
}

const NUM_WORDS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, quince: 15, veinte: 20,
}

export function findQuantity(n: string): number | null {
  const units = '(?:trajes?|conjuntos?|unidades|piezas?|juegos?)'
  const people = '(?:personas|bailarines|integrantes|danzarines|chicos|chicas|ninos|ninas|hombres|mujeres|socios|amigos)'
  const word = Object.keys(NUM_WORDS).join('|')
  const re = new RegExp(`\\b(\\d{1,3}|${word})\\s*${units}\\b|\\bpara\\s+(\\d{1,3}|${word})\\s*${people}\\b`)
  const m = n.match(re)
  if (!m) return null
  const raw = m[1] ?? m[2]
  const v = /^\d+$/.test(raw) ? parseInt(raw, 10) : NUM_WORDS[raw]
  return v && v > 0 ? v : null
}

export function findMaxPrice(n: string): number | null {
  const unit = '(?!\\s*(?:trajes?|personas|unidades|dias|piezas?|conjuntos?|bailarines|integrantes|juegos?))'
  const pre = '(?:menos de|menor a|menos que|hasta|maximo|max|como maximo|no mas de|por debajo de|bajo|presupuesto de|tengo|cuento con)'
  const a = n.match(new RegExp(`\\b${pre}\\s*(?:bs\\.?|bolivianos|\\$)?\\s*(\\d{2,5})\\b${unit}`))
  const b = n.match(/\b(\d{2,5})\s*(?:bs|bolivianos)\s*(?:o menos|como maximo|maximo)\b/)
  const v = a ? parseInt(a[1], 10) : b ? parseInt(b[1], 10) : null
  return v !== null && v >= 30 ? v : null
}

export const wantsCheap = (n: string): boolean => /\b(barat[oa]s?|economic[oa]s?|accesibles?|mas barat[oa]s?)\b/.test(n)

/** "el primero", "el segundo", "el último" → índice (0-based, -1 = último). */
export function findOrdinal(n: string): number | null {
  const m = n.match(/\b(primer[oa]?|1ro|segund[oa]|2do|tercer[oa]?|3ro|cuart[oa]|4to|ultim[oa])\b/)
  if (!m) return null
  const w = m[1]
  if (w.startsWith('primer') || w === '1ro') return 0
  if (w.startsWith('segund') || w === '2do') return 1
  if (w.startsWith('tercer') || w === '3ro') return 2
  if (w.startsWith('cuart') || w === '4to') return 3
  return -1
}

export const refersToPrevious = (n: string): boolean => /\b(ese|esa|este|esta|el mismo|la misma|ese traje|dicho)\b/.test(n)

// ---------------------------------------------------------------- fechas
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MONTH_RE = '(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)'
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']

export const ymd = (d: Date): string => d.toISOString().slice(0, 10)
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d))
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000)
const todayUtc = (now: Date) => utc(now.getFullYear(), now.getMonth(), now.getDate())

function makeDate(day: number, month: number, year: number | null, today: Date): string | null {
  let y = year === null ? today.getUTCFullYear() : year < 100 ? 2000 + year : year
  const build = (yy: number) => utc(yy, month, day)
  let d = build(y)
  if (d.getUTCMonth() !== month || d.getUTCDate() !== day) return null // p. ej. 31 de abril
  if (year === null && d < today) {
    y += 1
    d = build(y)
    if (d.getUTCMonth() !== month || d.getUTCDate() !== day) return null
  }
  return ymd(d)
}

/**
 * Fechas mencionadas, en orden: ISO (2026-12-10), "10/12", "10 de diciembre", rangos ("del 10 al 12 de diciembre"),
 * y relativas ("hoy", "mañana", "pasado mañana", "el sábado", "fin de semana", "en 5 días").
 */
export function findDates(rawNorm: string, now: Date): string[] {
  const today = todayUtc(now)
  let t = ' ' + stripCodes(rawNorm) + ' '
  const found: { at: number; date: string }[] = []
  const take = (re: RegExp, build: (m: RegExpMatchArray) => string[]) => {
    for (const m of [...t.matchAll(re)]) {
      const ds = build(m).filter(Boolean)
      if (ds.length) {
        ds.forEach((date, i) => found.push({ at: (m.index ?? 0) + i, date }))
        t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index! + m[0].length)
      }
    }
  }
  const mi = (name: string) => MONTHS.indexOf(name === 'setiembre' ? 'septiembre' : name)

  // 1) ISO
  take(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => {
    const d = utc(+m[1], +m[2] - 1, +m[3])
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? [ymd(d)] : []
  })
  // 2) "del 10 al 12 de diciembre [de 2026]"
  take(new RegExp(`\\b(?:del|desde el|desde)\\s*(\\d{1,2})\\s*(?:al|hasta el|hasta|a)\\s*(\\d{1,2})\\s*de\\s*${MONTH_RE}(?:\\s*(?:de|del)?\\s*(\\d{4}))?\\b`, 'g'), (m) => {
    const mo = mi(m[3]), y = m[4] ? +m[4] : null
    return [makeDate(+m[1], mo, y, today) ?? '', makeDate(+m[2], mo, y, today) ?? '']
  })
  // 3) "10 de diciembre al 12 de diciembre"
  take(new RegExp(`\\b(\\d{1,2})\\s*de\\s*${MONTH_RE}\\s*(?:al|hasta el|hasta|a)\\s*(\\d{1,2})\\s*de\\s*${MONTH_RE}(?:\\s*(?:de|del)?\\s*(\\d{4}))?\\b`, 'g'), (m) => {
    const y = m[5] ? +m[5] : null
    return [makeDate(+m[1], mi(m[2]), y, today) ?? '', makeDate(+m[3], mi(m[4]), y, today) ?? '']
  })
  // 4) "10 de diciembre [de 2026]"
  take(new RegExp(`\\b(\\d{1,2})\\s*de\\s*${MONTH_RE}(?:\\s*(?:de|del)?\\s*(\\d{4}))?\\b`, 'g'), (m) => [makeDate(+m[1], mi(m[2]), m[3] ? +m[3] : null, today) ?? ''])
  // 5) "10/12" o "10/12/2026"
  take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g, (m) => [makeDate(+m[1], +m[2] - 1, m[3] ? +m[3] : null, today) ?? ''])
  // 6) relativas
  t = t.replace(/\b(?:por|en|de|a) la manana\b/g, ' ')
  take(/\bpasado manana\b/g, () => [ymd(addDays(today, 2))])
  take(/\bmanana\b/g, () => [ymd(addDays(today, 1))])
  take(/\bhoy\b/g, () => [ymd(today)])
  take(/\bfin de semana\b/g, () => {
    const sat = addDays(today, (6 - today.getUTCDay() + 7) % 7)
    return [ymd(sat), ymd(addDays(sat, 1))]
  })
  take(/\ben (\d{1,3}) dias\b/g, (m) => [ymd(addDays(today, +m[1]))])
  take(/\ben una semana\b/g, () => [ymd(addDays(today, 7))])
  take(new RegExp(`\\b(?:el|este|proximo|el proximo)\\s+(${WEEKDAYS.join('|')})\\b`, 'g'), (m) => {
    const target = WEEKDAYS.indexOf(m[1])
    return [ymd(addDays(today, (target - today.getUTCDay() + 7) % 7))]
  })

  return found.sort((a, b) => a.at - b.at).map((f) => f.date)
}

/** [inicio, fin] a partir de las fechas halladas (una sola fecha = alquiler de un día). */
export function toRange(dates: string[]): { start: string; end: string } | null {
  if (dates.length === 0) return null
  const sorted = [...dates].sort()
  return { start: sorted[0], end: sorted[sorted.length - 1] }
}

export function formatDateEs(isoDay: string): string {
  const [y, m, d] = isoDay.split('-').map(Number)
  return `${d} de ${MONTHS[m - 1]} de ${y}`
}

// ---------------------------------------------------------------- nombre de un traje
const nameTokens = (name: string) => tokens(norm(name)).filter((t) => !STOP.has(t) && t.length > 1)

/**
 * Traje al que se refiere el texto por su nombre ("el cholita de gala", "china elegance").
 * Solo devuelve un traje si coincide claramente y es el único mejor (si hay empate, no adivina).
 */
export function findCostumeByName(n: string, catalog: Costume[]): Costume | null {
  const words = new Set(tokens(stripCodes(n)))
  const has = (w: string) => words.has(w) || words.has(w + 's') || (w.endsWith('s') && words.has(w.slice(0, -1)))
  const scored = catalog
    .map((c) => {
      const nt = nameTokens(c.name)
      const hits = nt.filter(has).length
      return { c, hits, score: nt.length ? hits / nt.length : 0 }
    })
    .filter((x) => x.hits >= 2 && x.score >= 0.66)
    .sort((a, b) => b.score - a.score || b.hits - a.hits)
  if (scored.length === 0) return null
  if (scored.length > 1 && scored[1].score === scored[0].score && scored[1].hits === scored[0].hits) return null
  return scored[0].c
}

/** Palabras que quedan para buscar libremente en nombre y descripción ("elegante", "bordado", "gala"…). */
export function keywords(n: string): string[] {
  const used = new Set([
    ...tokens(n).filter((t) => STOP.has(t)),
    'busco', 'quiero', 'necesito', 'muestrame', 'recomienda', 'recomiendame', 'recomiendas', 'tienen', 'catalogo', 'opciones',
    'barato', 'baratos', 'barata', 'baratas', 'economico', 'economicos', 'economica', 'economicas', 'accesible', 'accesibles',
    'caporal', 'caporales', 'bailar', 'baile', 'evento', 'fiesta', 'entrada', 'convite', 'carnaval', 'gustaria', 'hay',
  ])
  // Las palabras que ya definen una categoría («hijo», «cholita», «macho caporal»…) no se repiten como texto libre.
  let rest = stripCodes(n)
  for (const [, re] of CATEGORY_WORDS) rest = rest.replace(new RegExp(re.source, 'g'), ' ')
  return tokens(rest.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 2 && !used.has(t) && !/^\d+$/.test(t) && !/^(talla|xl|xxl)$/.test(t))
}

/** ¿La palabra aparece como palabra (o su singular/plural) en el texto del traje? No usa coincidencia parcial de letras. */
export function textHasWord(haystackNorm: string, word: string): boolean {
  return tokens(haystackNorm).some((t) => t === word || (word.length >= 4 && t.startsWith(word)) || (t.length >= 4 && word.startsWith(t)))
}
