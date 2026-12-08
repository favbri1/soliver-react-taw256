import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { makeId, nextNumber } from '../domain/ids'
import { normalizePhone } from '../domain/names'
import { ACTIVE_RESERVATION_STATUSES, type ClientStatus } from '../domain/types'
import { Client, Reservation } from '../entities'

export interface ClientView {
  id: string
  name: string
  phone: string
  email: string
  documentId: string
  totalRentals: number
  activeReservations: number
  status: ClientStatus
  since: string
}

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
  ) {}

  async list(): Promise<ClientView[]> {
    const [clients, reservations] = await Promise.all([this.clients.find(), this.reservations.find()])
    return clients.sort((a, b) => a.id.localeCompare(b.id)).map((c) => this.toView(c, reservations))
  }

  async findById(id: string): Promise<ClientView> {
    const c = await this.clients.findOne({ where: { id } })
    if (!c) throw new NotFoundException({ message: 'Cliente no encontrado.' })
    return this.toView(c, await this.reservations.find({ where: { clientId: id } }))
  }

  /** Reutiliza al cliente si ya existe (mismo teléfono o correo); si no, lo crea. */
  async findOrCreate(input: { name: string; phone: string; email?: string }): Promise<Client> {
    const phone = normalizePhone(input.phone)
    const email = (input.email ?? '').trim().toLowerCase()
    const all = await this.clients.find()
    const existing = all.find((c) => normalizePhone(c.phone) === phone || (email !== '' && c.email.toLowerCase() === email))
    if (existing) return existing
    return this.clients.save(
      this.clients.create({
        id: makeId('CLI', nextNumber(all.map((c) => c.id))),
        name: input.name.trim().replace(/\s+/g, ' '),
        phone: input.phone.trim(),
        email,
        documentId: '',
        totalRentals: 0,
        status: 'Nuevo',
        since: new Date().toISOString().slice(0, 10),
      }),
    )
  }

  async addRental(clientId: string): Promise<void> {
    const c = await this.clients.findOne({ where: { id: clientId } })
    if (c) {
      c.totalRentals += 1
      await this.clients.save(c)
    }
  }

  private toView(c: Client, reservations: Reservation[]): ClientView {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      documentId: c.documentId,
      totalRentals: c.totalRentals,
      activeReservations: reservations.filter((r) => r.clientId === c.id && ACTIVE_RESERVATION_STATUSES.includes(r.status)).length,
      status: c.status,
      since: c.since,
    }
  }
}
