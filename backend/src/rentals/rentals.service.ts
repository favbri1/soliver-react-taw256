import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Rental } from '../entities'

@Injectable()
export class RentalsService {
  constructor(@InjectRepository(Rental) private readonly rentals: Repository<Rental>) {}

  async list(): Promise<Rental[]> {
    return (await this.rentals.find()).sort((a, b) => a.id.localeCompare(b.id))
  }

  async findById(id: string): Promise<Rental> {
    const r = await this.rentals.findOne({ where: { id } })
    if (!r) throw new NotFoundException({ message: 'Alquiler no encontrado.' })
    return r
  }
}
