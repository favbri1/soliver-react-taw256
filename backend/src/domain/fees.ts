import { hoursBetween } from './dates'
import type { ReturnCondition } from './types'

export const LATE_FEE_PER_6H_BLOCK = 5
export const MISSING_PIECE_FEE = 80

/** Multa por retraso (Bs. 5 por cada bloque de 6 horas) y por piezas faltantes (Bs. 80 c/u). */
export function calculateReturnFee(dueAt: string, returnedAt: string, missingPieceCount: number) {
  const lateHours = Math.max(0, hoursBetween(returnedAt, dueAt))
  const lateFee = lateHours > 0 ? Math.ceil(lateHours / 6) * LATE_FEE_PER_6H_BLOCK : 0
  const missingFee = missingPieceCount * MISSING_PIECE_FEE
  return { lateHours, lateFee, missingFee, totalFee: lateFee + missingFee }
}

export function deriveCondition(missingCount: number, damageNotes: string, lateHours: number): ReturnCondition {
  if (missingCount > 0) return 'Incompleta'
  if (damageNotes.trim()) return 'ConDanos'
  if (lateHours > 0) return 'ConRetraso'
  return 'Completa'
}
