import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { makeId, nextNumber } from '../domain/ids'
import { Payment, Reservation } from '../entities'
import type { CreatePaymentDto } from './dto/payment.dto'

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
  ) {}

  async list(): Promise<Payment[]> {
    return (await this.payments.find()).sort((a, b) => b.date.localeCompare(a.date))
  }

  async create(dto: CreatePaymentDto): Promise<Payment> {
    const reservation = await this.reservations.findOne({ where: { id: dto.reservationId } })
    if (!reservation) throw new NotFoundException({ field: 'reservationId', message: 'Reserva no encontrada.' })
    const all = await this.payments.find()
    const n = nextNumber(all.map((p) => p.id))
    return this.payments.save(
      this.payments.create({
        id: makeId('PAG', n),
        code: makeId('PAG', n),
        reservationId: reservation.id,
        clientId: reservation.clientId,
        concept: dto.concept.trim(),
        amount: dto.amount,
        method: dto.method,
        status: dto.status ?? 'Pagado',
        date: new Date().toISOString().slice(0, 19),
      }),
    )
  }
}
