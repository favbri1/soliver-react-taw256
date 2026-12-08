/** Siguiente número correlativo a partir de ids/códigos como 'RES-007' o 'SOL-2026-00118'. */
export function nextNumber(values: string[]): number {
  let max = 0
  for (const v of values) {
    const m = v.match(/(\d+)$/)
    if (m) max = Math.max(max, parseInt(m[1], 10))
  }
  return max + 1
}

export function makeId(prefix: string, n: number, pad = 3): string {
  return `${prefix}-${String(n).padStart(pad, '0')}`
}

/** Código público de una reserva: SOL-2026-00123 (alquiler) o VTA-2026-00123 (venta). */
export function makeReservationCode(operation: 'Alquiler' | 'Venta', year: number, n: number): string {
  return `${operation === 'Venta' ? 'VTA' : 'SOL'}-${year}-${String(n).padStart(5, '0')}`
}
