import type { Payment } from '@/types'
import { payments as mockPayments } from '@/mocks/payments'
import { delay } from '@/utils/async'
import { API_ENABLED, http } from '@/lib/api'

// Reemplazar por: GET /api/payments, POST /api/payments

export const paymentService = {
  async getPayments(): Promise<Payment[]> {
    if (API_ENABLED) return http<Payment[]>('GET', '/payments')
    return delay([...mockPayments], 200)
  },
  async getPaymentsByReservation(reservationId: string): Promise<Payment[]> {
    if (API_ENABLED) return (await http<Payment[]>('GET', '/payments')).filter((p) => p.reservationId === reservationId)
    return delay(mockPayments.filter((p) => p.reservationId === reservationId), 150)
  },
}
