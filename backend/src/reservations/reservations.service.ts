import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { ClientsService } from '../clients/clients.service'
import { overlaps } from '../domain/dates'
import { makeId, makeReservationCode, nextNumber } from '../domain/ids'
import { maskName } from '../domain/names'
import { calcOrder, canBeSold } from '../domain/pricing'
import { ACTIVE_RESERVATION_STATUSES, type ReservationStatus } from '../domain/types'
import { validateFullName, validateOptionalEmail, validatePhone } from '../domain/validators'
import { Costume, Reservation } from '../entities'
import type { CreateReservationDto } from './dto/reservation.dto'

export interface AvailabilityResult {
  available: boolean
  /** Solo fechas: no se exponen códigos ni datos de otras reservas. */
  conflicts: { startDate: string; endDate: string }[]
}

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
    @InjectRepository(Costume) private readonly costumes: Repository<Costume>,
    private readonly clients: ClientsService,
  ) {}

  async list(): Promise<Reservation[]> {
    return (await this.reservations.find()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  /** Reservas de ALQUILER de un traje (calendario). Las ventas no ocupan fechas. */
  async byCostume(costumeId: string): Promise<Reservation[]> {
    const all = await this.reservations.find({ where: { costumeId } })
    return all.filter((r) => r.operation === 'Alquiler').sort((a, b) => a.startDate.localeCompare(b.startDate))
  }

  async checkAvailability(costumeId: string, startDate: string, endDate: string): Promise<AvailabilityResult> {
    if (new Date(endDate) < new Date(startDate)) throw new BadRequestException({ field: 'endDate', message: 'La fecha de devolución no puede ser anterior al inicio.' })
    const active = (await this.byCostume(costumeId)).filter((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status))
    const conflicts = active.filter((r) => overlaps(startDate, endDate, r.startDate, r.endDate))
    return { available: conflicts.length === 0, conflicts: conflicts.map((r) => ({ startDate: r.startDate, endDate: r.endDate })) }
  }

  /**
   * Crea una reserva de alquiler o un pedido de compra.
   * El servidor NO confía en los importes del cliente: los recalcula con el precio vigente del traje.
   */
  async create(dto: CreateReservationDto): Promise<Reservation> {
    const costume = await this.costumes.findOne({ where: { id: dto.costumeId } })
    if (!costume) throw new NotFoundException({ field: 'costumeId', message: 'El traje no existe o ya no está disponible.' })

    const operation = dto.operation ?? 'Alquiler'
    if (operation === 'Venta' && !canBeSold(costume)) {
      throw new BadRequestException({ field: 'operation', message: 'Este traje no está a la venta; solo se puede alquilar.' })
    }

    // Tallas: una por unidad y todas deben existir en el traje.
    if (dto.sizes.length !== dto.quantity) throw new BadRequestException({ field: 'sizes', message: 'Debes elegir una talla por cada traje.' })
    const invalidSize = dto.sizes.find((s) => !costume.availableSizes.includes(s))
    if (invalidSize) throw new BadRequestException({ field: 'sizes', message: `La talla ${invalidSize} no está disponible para este traje.` })

    // Datos del cliente (mismas reglas que el formulario).
    const clientError =
      validateFullName(dto.client.name) || validatePhone(dto.client.phone) || validateOptionalEmail(dto.client.email ?? '')
    if (clientError) throw new BadRequestException({ field: 'client', message: clientError })

    // Fechas.
    let startDate: string
    let endDate: string
    if (operation === 'Venta') {
      startDate = endDate = new Date().toISOString().slice(0, 19)
    } else {
      if (!dto.startDate || !dto.endDate) throw new BadRequestException({ field: 'startDate', message: 'Indica las fechas de alquiler.' })
      startDate = dto.startDate
      endDate = dto.endDate
      const yesterday = Date.now() - 86_400_000
      if (new Date(startDate).getTime() < yesterday) throw new BadRequestException({ field: 'startDate', message: 'La fecha de inicio no puede estar en el pasado.' })
      const availability = await this.checkAvailability(costume.id, startDate, endDate)
      if (!availability.available) throw new BadRequestException({ code: 'NOT_AVAILABLE', field: 'startDate', message: 'El traje no está disponible en esas fechas.' })
    }

    const client = await this.clients.findOrCreate(dto.client)
    const totals = calcOrder(costume, operation, dto.quantity)

    const all = await this.reservations.find()
    const n = nextNumber(all.map((r) => r.id))
    // Número del código público: siempre mayor a los existentes (y desde 101, como los datos de ejemplo).
    const codeSeq = Math.max(nextNumber(all.map((r) => r.code)), 100 + n)
    const reservation = this.reservations.create({
      id: makeId('RES', n),
      code: makeReservationCode(operation, new Date().getFullYear(), codeSeq),
      operation,
      costumeId: costume.id,
      clientId: client.id,
      size: dto.sizes[0],
      quantity: dto.quantity,
      sizes: dto.sizes,
      startDate,
      endDate,
      status: 'Pendiente',
      rentalAmount: operation === 'Venta' ? 0 : totals.subtotal,
      saleAmount: operation === 'Venta' ? totals.subtotal : null,
      depositAmount: totals.deposit,
      advanceAmount: totals.advance,
      totalAmount: totals.total,
      depositStatus: 'Pendiente',
      createdAt: new Date().toISOString(),
    })
    const saved = await this.reservations.save(reservation)
    if (operation === 'Alquiler') await this.clients.addRental(client.id)
    return saved
  }

  /**
   * Consulta pública por código (SOL-… o VTA-…). Devuelve la reserva y solo el nombre ABREVIADO del cliente
   * (no teléfono ni correo), porque los códigos son correlativos y cualquiera podría probarlos.
   */
  async publicView(code: string): Promise<{ reservation: Reservation; clientName: string }> {
    const key = code.trim().toUpperCase()
    const reservation = (await this.reservations.find()).find((r) => r.code.toUpperCase() === key || r.id.toUpperCase() === key)
    if (!reservation) throw new NotFoundException({ message: 'No encontramos una reserva o compra con ese código.' })
    let clientName = ''
    try {
      clientName = maskName((await this.clients.findById(reservation.clientId)).name)
    } catch {
      clientName = ''
    }
    return { reservation, clientName }
  }

  async setStatus(id: string, status: ReservationStatus): Promise<Reservation> {
    const r = await this.reservations.findOne({ where: { id } })
    if (!r) throw new NotFoundException({ message: 'Reserva no encontrada.' })
    r.status = status
    return this.reservations.save(r)
  }
}
