import type { Rental } from '@/types'
import { rentals as mockRentals } from '@/mocks/rentals'
import { delay } from '@/utils/async'
import { API_ENABLED, ApiError, http } from '@/lib/api'

// Reemplazar por: GET /api/rentals, PATCH /api/rentals/:id

export const rentalService = {
  async getRentals(): Promise<Rental[]> {
    if (API_ENABLED) return http<Rental[]>('GET', '/rentals')
    return delay([...mockRentals], 220)
  },
  async getRentalById(id: string): Promise<Rental | undefined> {
    if (API_ENABLED) {
      try {
        return await http<Rental>('GET', `/rentals/${encodeURIComponent(id)}`)
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return undefined
        throw e
      }
    }
    return delay(mockRentals.find((r) => r.id === id), 150)
  },
}
