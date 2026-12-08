import type { Client } from '@/types'
import { clients as mockClients } from '@/mocks/clients'
import { delay } from '@/utils/async'
import { API_ENABLED, ApiError, http } from '@/lib/api'

// Modo dual: GET /api/clients y GET /api/clients/:id (requieren sesión) o datos de ejemplo.

export interface ClientInput {
  name: string
  phone: string
  email?: string
}

export const clientService = {
  async getClients(): Promise<Client[]> {
    if (API_ENABLED) return http<Client[]>('GET', '/clients')
    return delay([...mockClients], 200)
  },
  async getClientById(id: string): Promise<Client | undefined> {
    if (API_ENABLED) {
      try {
        return await http<Client>('GET', `/clients/${encodeURIComponent(id)}`)
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return undefined
        throw e
      }
    }
    return delay(mockClients.find((c) => c.id === id), 150)
  },

  /** Solo datos de ejemplo: registra al cliente de una reserva nueva (con la API lo hace el servidor). */
  findOrCreateMock(input: ClientInput): Client {
    const digits = (p: string) => p.replace(/[\s-]/g, '').replace(/^\+?591/, '')
    const existing = mockClients.find((c) => digits(c.phone) === digits(input.phone))
    if (existing) return existing
    const next = mockClients.reduce((m, c) => Math.max(m, parseInt(c.id.replace(/\D/g, ''), 10) || 0), 0) + 1
    const client: Client = {
      id: `CLI-${String(next).padStart(3, '0')}`,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: (input.email ?? '').trim(),
      documentId: '',
      totalRentals: 0,
      activeReservations: 0,
      status: 'Nuevo',
      since: new Date().toISOString().slice(0, 10),
    }
    mockClients.push(client)
    return client
  },
}
