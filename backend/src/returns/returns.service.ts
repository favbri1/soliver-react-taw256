import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { calculateReturnFee, deriveCondition } from '../domain/fees'
import { makeId, nextNumber } from '../domain/ids'
import { Piece, Rental, Reservation, ReturnRecord } from '../entities'
import type { CreateReturnDto } from './dto/return.dto'

@Injectable()
export class ReturnsService {
  constructor(
    @InjectRepository(ReturnRecord) private readonly returns: Repository<ReturnRecord>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
    @InjectRepository(Piece) private readonly pieces: Repository<Piece>,
  ) {}

  async list(): Promise<ReturnRecord[]> {
    return (await this.returns.find()).sort((a, b) => b.returnedAt.localeCompare(a.returnedAt))
  }

  /** Registra la devolución: calcula multas por retraso y piezas faltantes y cierra el alquiler. */
  async create(dto: CreateReturnDto): Promise<ReturnRecord> {
    const rental = await this.rentals.findOne({ where: { id: dto.rentalId } })
    if (!rental) throw new NotFoundException({ field: 'rentalId', message: 'Alquiler no encontrado.' })
    if (rental.status === 'Devuelto') throw new ConflictException({ field: 'rentalId', message: 'Este alquiler ya fue devuelto.' })

    const missing = dto.missingPieceIds ?? []
    if (missing.length > 0) {
      const own = (await this.pieces.find({ where: { costumeId: rental.costumeId } })).map((p) => p.id)
      const foreign = missing.find((id) => !own.includes(id))
      if (foreign) throw new BadRequestException({ field: 'missingPieceIds', message: `La pieza ${foreign} no pertenece a este traje.` })
    }

    const returnedAt = dto.returnedAt ?? new Date().toISOString().slice(0, 19)
    const fee = calculateReturnFee(rental.returnDueAt, returnedAt, missing.length)
    const damageNotes = dto.damageNotes ?? ''
    const all = await this.returns.find()
    const n = nextNumber(all.map((r) => r.id))

    const record = await this.returns.save(
      this.returns.create({
        id: makeId('DEV', n),
        code: makeId('DEV', n),
        rentalId: rental.id,
        returnedAt,
        condition: deriveCondition(missing.length, damageNotes, fee.lateHours),
        missingPieceIds: missing,
        damageNotes,
        lateHours: fee.lateHours,
        lateFee: fee.lateFee,
        missingFee: fee.missingFee,
        totalFee: fee.totalFee,
        observations: dto.observations ?? '',
      }),
    )

    rental.status = 'Devuelto'
    await this.rentals.save(rental)
    const reservation = await this.reservations.findOne({ where: { id: rental.reservationId } })
    if (reservation) {
      reservation.status = 'Devuelta'
      await this.reservations.save(reservation)
    }
    for (const id of missing) {
      const piece = await this.pieces.findOne({ where: { id } })
      if (piece) {
        piece.status = 'Extraviado'
        await this.pieces.save(piece)
      }
    }
    return record
  }
}
