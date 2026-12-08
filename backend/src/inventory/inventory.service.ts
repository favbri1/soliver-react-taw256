import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { COSTUME_STATUSES, type InventoryDistribution } from '../domain/types'
import { Costume, Piece } from '../entities'

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Costume) private readonly costumes: Repository<Costume>,
    @InjectRepository(Piece) private readonly pieces: Repository<Piece>,
  ) {}

  async piecesByCostume(costumeId: string): Promise<Piece[]> {
    const all = await this.pieces.find({ where: { costumeId } })
    return all.sort((a, b) => a.id.localeCompare(b.id))
  }

  async allPieces(): Promise<Piece[]> {
    return (await this.pieces.find()).sort((a, b) => a.id.localeCompare(b.id))
  }

  /** Cantidad de trajes ACTIVOS por estado. */
  async distribution(): Promise<InventoryDistribution[]> {
    const costumes = await this.costumes.find()
    return COSTUME_STATUSES.map((status) => ({ status, count: costumes.filter((c) => c.status === status).length })).filter((d) => d.count > 0)
  }

  async setPieceStatus(id: string, status: string): Promise<Piece> {
    if (!(COSTUME_STATUSES as readonly string[]).includes(status)) throw new BadRequestException({ field: 'status', message: 'Estado de pieza no válido.' })
    const piece = await this.pieces.findOne({ where: { id } })
    if (!piece) throw new NotFoundException({ message: 'Pieza no encontrada.' })
    piece.status = status as Piece['status']
    return this.pieces.save(piece)
  }
}
