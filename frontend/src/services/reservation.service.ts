import type { Reservation } from '@/types'
import { reservations as mockReservations, getReservationsByCostume } from '@/mocks/reservations'
import { delay } from '@/utils/async'
import { operationOf } from '@/utils/pricing'
import { API_ENABLED, ApiError, http, qs } from '@/lib/api'
import { clientService, type ClientInput } from '@/services/client.service'

// Modo dual: con VITE_API_URL se usa la API (GET/POST /reservations, /reservations/availability…);
// sin esa variable, los datos de ejemplo en memoria.

let reservationSeq = mockReservations.length + 1

export interface AvailabilityQuery {
  costumeId: string
  startDate: string
  endDate: string
}

export interface AvailabilityResult {
  available: boolean
  /** Solo fechas ocupadas (la API no expone códigos ni datos de otras reservas). */
  conflicts: Pick<Reservation, 'startDate' | 'endDate'>[]
}

/** Datos para crear una reserva (alquiler) o una compra (venta). Con la API, el servidor recalcula los importes. */
export type CreateReservationInput = Omit<Reservation, 'id' | 'code' | 'createdAt' | 'status' | 'depositStatus' | 'clientId'> & {
  client: ClientInput
}

/** Consulta pública por código: la reserva y solo el nombre ABREVIADO del cliente. */
export interface PublicReservationView {
  reservation: Reservation
  clientName: string
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd)
}

function maskName(full: string): string {
  const parts = full.trim().split(/\s+/)
  return parts.length <= 1 ? parts[0] ?? '' : `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`
}

export const reservationService = {
  async getReservations(): Promise<Reservation[]> {
    if (API_ENABLED) return http<Reservation[]>('GET', '/reservations')
    return delay([...mockReservations], 220)
  },

  async getReservationsByCostume(costumeId: string): Promise<Reservation[]> {
    if (API_ENABLED) return http<Reservation[]>('GET', `/reservations/by-costume/${encodeURIComponent(costumeId)}`)
    // El calendario es de alquileres: las ventas no ocupan fechas.
    return delay(getReservationsByCostume(costumeId).filter((r) => operationOf(r) === 'Alquiler'), 180)
  },

  async checkAvailability(query: AvailabilityQuery): Promise<AvailabilityResult> {
    if (API_ENABLED) return http<AvailabilityResult>('GET', '/reservations/availability' + qs({ ...query }))
    // Solo los alquileres ocupan fechas; una venta no bloquea la disponibilidad.
    const active = getReservationsByCostume(query.costumeId).filter(
      (r) =>
        operationOf(r) === 'Alquiler' &&
        ['Pendiente', 'Confirmada', 'Preparando', 'Entregada', 'EnAlquiler'].includes(r.status),
    )
    const conflicts = active.filter((r) => overlaps(query.startDate, query.endDate, r.startDate, r.endDate))
    return delay({ available: conflicts.length === 0, conflicts }, 350)
  },

  async createReservation(input: CreateReservationInput): Promise<Reservation> {
    if (API_ENABLED) {
      const isSale = input.operation === 'Venta'
      return http<Reservation>('POST', '/reservations', {
        costumeId: input.costumeId,
        operation: input.operation ?? 'Alquiler',
        quantity: input.quantity ?? 1,
        sizes: input.sizes ?? [input.size],
        ...(isSale ? {} : { startDate: input.startDate, endDate: input.endDate }),
        client: { name: input.client.name, phone: input.client.phone, ...(input.client.email ? { email: input.client.email } : {}) },
      })
    }
    const client = clientService.findOrCreateMock(input.client)
    const { client: _client, ...rest } = input
    const id = `RES-${String(reservationSeq).padStart(3, '0')}`
    // Las ventas usan un prefijo propio para distinguirlas del alquiler.
    const prefix = input.operation === 'Venta' ? 'VTA' : 'SOL'
    const code = `${prefix}-2026-${String(100 + reservationSeq).padStart(5, '0')}`
    reservationSeq += 1
    const reservation: Reservation = {
      ...rest,
      clientId: client.id,
      id,
      code,
      status: 'Pendiente',
      // En ventas no hay depósito; este campo no se muestra en ninguna pantalla.
      depositStatus: 'Pendiente',
      createdAt: new Date().toISOString(),
    }
    mockReservations.push(reservation)
    return delay(reservation, 400)
  },

  /** Busca por id o por código (SOL-… / VTA-…). */
  async getReservationById(id: string): Promise<Reservation | undefined> {
    return (await this.getPublicView(id))?.reservation
  },

  async getPublicView(codeOrId: string): Promise<PublicReservationView | undefined> {
    if (API_ENABLED) {
      try {
        return await http<PublicReservationView>('GET', `/reservations/by-code/${encodeURIComponent(codeOrId.trim())}`)
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return undefined
        throw e
      }
    }
    const reservation = mockReservations.find((r) => r.id === codeOrId || r.code === codeOrId)
    if (!reservation) return delay(undefined, 150)
    const client = await clientService.getClientById(reservation.clientId)
    return delay({ reservation, clientName: client ? maskName(client.name) : '' }, 150)
  },
}
