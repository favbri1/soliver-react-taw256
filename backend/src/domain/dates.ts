export const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

/** Dos intervalos se cruzan (estrictamente: terminar justo cuando otro empieza no es cruce). */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd)
}

/** Horas completas entre a y b (a - b), truncadas hacia cero, igual que date-fns differenceInHours. */
export function hoursBetween(a: string, b: string): number {
  return Math.trunc((new Date(a).getTime() - new Date(b).getTime()) / 3_600_000)
}

/** 'YYYY-MM-DD' de una fecha (UTC). */
export function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/**
 * Desplaza N días una fecha "ingenua" ('YYYY-MM-DDTHH:mm:ss' o 'YYYY-MM-DD') sin tocar la zona horaria.
 * Se usa para que los datos de ejemplo siempre queden cerca de "hoy".
 */
export function shiftNaiveIso(s: string, days: number): string {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?$/)
  if (!m) return s
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)) + days * 86_400_000
  const iso = new Date(t).toISOString()
  return m[4] === undefined ? iso.slice(0, 10) : iso.slice(0, 19)
}

/** Días enteros entre dos 'YYYY-MM-DD'. */
export function daysBetweenKeys(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86_400_000)
}
