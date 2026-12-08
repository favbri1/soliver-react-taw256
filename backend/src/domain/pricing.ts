import type { OperationType } from './types'

/** Porcentaje del anticipo para confirmar una reserva o pedido. */
export const ADVANCE_PERCENT = 0.5

export interface PricedCostume {
  rentalPrice: number
  deposit: number
  salePrice?: number | null
  saleAvailable?: boolean
}

/** ¿El traje se ofrece también para compra? (requiere un precio de venta válido). */
export function canBeSold(c: PricedCostume): boolean {
  return !!c.saleAvailable && typeof c.salePrice === 'number' && c.salePrice > c.rentalPrice
}

export interface OrderTotals {
  unitPrice: number
  subtotal: number
  deposit: number
  total: number
  advance: number
}

/**
 * Totales de un pedido según la modalidad (el servidor SIEMPRE los calcula; nunca confía en el cliente):
 *  - Alquiler: (alquiler + depósito) × cantidad; anticipo = 50% del alquiler.
 *  - Venta:    precio de venta × cantidad, sin depósito; anticipo = 50% del total.
 */
export function calcOrder(c: PricedCostume, mode: OperationType, quantity: number): OrderTotals {
  const unitPrice = mode === 'Venta' ? c.salePrice ?? 0 : c.rentalPrice
  const subtotal = unitPrice * quantity
  const deposit = mode === 'Venta' ? 0 : c.deposit * quantity
  return { unitPrice, subtotal, deposit, total: subtotal + deposit, advance: Math.round(subtotal * ADVANCE_PERCENT) }
}
