import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { InjectRepository } from '@nestjs/typeorm'
import * as bcrypt from 'bcryptjs'
import { DeepPartial, Repository } from 'typeorm'
import { dayKey, daysBetweenKeys, shiftNaiveIso } from '../domain/dates'
import { makeId, makeReservationCode } from '../domain/ids'
import { calcOrder } from '../domain/pricing'
import { Client, Costume, Payment, Piece, Rental, Reservation, ReturnRecord } from '../entities'
import { UsersService } from '../users/users.service'
import seedJson from './data/seed.json'

// Los datos de ejemplo del frontend (src/mocks) guardan sus fechas alrededor de esta fecha.
const MOCK_BASE_DAY = '2026-09-12'

/* eslint-disable @typescript-eslint/no-explicit-any */
interface SeedData {
  costumes: any[]
  pieces: any[]
  clients: any[]
  reservations: any[]
  rentals: any[]
  returns: any[]
  payments: any[]
}

/** Generador pseudoaleatorio determinista: el historial de ejemplo es siempre el mismo. */
export function lcg(seed: number): () => number {
  let s = seed
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296
}

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name)

  constructor(
    private readonly config: ConfigService,
    private readonly users: UsersService,
    @InjectRepository(Costume) private readonly costumes: Repository<Costume>,
    @InjectRepository(Piece) private readonly pieces: Repository<Piece>,
    @InjectRepository(Client) private readonly clients: Repository<Client>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(ReturnRecord) private readonly returns: Repository<ReturnRecord>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedUsers()
    if (this.config.get<boolean>('seed.demoData') ?? true) await this.seedDemoData()
  }

  /** Crea las cuentas iniciales si la tabla de usuarios está vacía. */
  async seedUsers(): Promise<void> {
    if ((await this.users.count()) > 0) return
    const admin = this.config.get<string>('seed.adminPassword') ?? 'Morenada#2026'
    const employee = this.config.get<string>('seed.employeePassword') ?? 'Tinku@2026!'
    await this.users.create({ fullName: 'Administrador SOLIVER', username: 'admin', email: 'admin@soliver.bo', passwordHash: await bcrypt.hash(admin, 10), role: 'Administrador' })
    await this.users.create({ fullName: 'Empleado SOLIVER', username: 'empleado', email: 'empleado@soliver.bo', passwordHash: await bcrypt.hash(employee, 10), role: 'Empleado' })
    this.logger.log('Usuarios iniciales creados: admin y empleado.')
  }

  /** Carga trajes, piezas, clientes y movimientos de ejemplo (solo si no hay trajes). */
  async seedDemoData(now: Date = new Date()): Promise<void> {
    if ((await this.costumes.find({ withDeleted: true })).length > 0) return
    const data = seedJson as unknown as SeedData
    // Las fechas de ejemplo se desplazan para que siempre queden alrededor de "hoy".
    const delta = daysBetweenKeys(MOCK_BASE_DAY, dayKey(now))
    const shift = (s: string) => shiftNaiveIso(s, delta)

    await this.costumes.save(
      data.costumes.map((c) =>
        this.costumes.create({
          id: c.id,
          code: c.code,
          name: c.name,
          category: c.category,
          description: c.description ?? '',
          rentalPrice: c.rentalPrice,
          deposit: c.deposit,
          saleAvailable: c.saleAvailable ?? false,
          salePrice: c.salePrice ?? null,
          availableSizes: c.availableSizes,
          images: c.images,
          status: c.status,
          featured: c.featured ?? false,
          rating: c.rating ?? null,
          totalRentals: c.totalRentals ?? 0,
        }),
      ),
    )
        await this.pieces.save(data.pieces.map((p) => this.pieces.create(p as DeepPartial<Piece>)))
    await this.clients.save(
      data.clients.map((c) =>
        this.clients.create({ id: c.id, name: c.name, phone: c.phone, email: c.email, documentId: c.documentId, totalRentals: c.totalRentals, status: c.status, since: c.since }),
      ),
    )

    const mockReservations = data.reservations.map((r) =>
      this.reservations.create({
        id: r.id,
        code: r.code,
        operation: r.operation ?? 'Alquiler',
        costumeId: r.costumeId,
        clientId: r.clientId,
        size: r.size,
        quantity: r.quantity ?? 1,
        sizes: r.sizes ?? [r.size],
        startDate: shift(r.startDate),
        endDate: shift(r.endDate),
        status: r.status,
        rentalAmount: r.rentalAmount,
        saleAmount: r.saleAmount ?? null,
        depositAmount: r.depositAmount,
        advanceAmount: r.advanceAmount,
        totalAmount: r.totalAmount,
        depositStatus: r.depositStatus,
        createdAt: shift(r.createdAt),
      }),
    )
    await this.reservations.save(mockReservations)
       await this.rentals.save(data.rentals.map((r) => this.rentals.create({ ...r, pickupAt: shift(r.pickupAt), returnDueAt: shift(r.returnDueAt) } as DeepPartial<Rental>)))
    await this.returns.save(data.returns.map((r) => this.returns.create({ ...r, returnedAt: shift(r.returnedAt) } as DeepPartial<ReturnRecord>)))
    await this.payments.save(data.payments.map((p) => this.payments.create({ ...p, date: shift(p.date) } as DeepPartial<Payment>)))
    await this.seedHistory(data, now)
    this.logger.log(`Datos de ejemplo cargados (fechas desplazadas ${delta} días).`)
  }

  /**
   * Historial de alquileres devueltos en los 5 meses anteriores, para que los gráficos de reservas,
   * ingresos y "trajes más reservados" tengan datos reales de varios meses. Es determinista.
   */
  private async seedHistory(data: SeedData, now: Date): Promise<void> {
    const rnd = lcg(2026)
    const costumes = data.costumes
    const counts = [8, 11, 13, 16, 19] // de hace 5 meses a hace 1 mes
    const methods = ['Efectivo', 'Transferencia', 'QR'] as const
    const reservations: Reservation[] = []
    const payments: Payment[] = []
    let n = data.reservations.length
    let p = data.payments.length
    const pad = (v: number) => String(v).padStart(2, '0')

    counts.forEach((count, idx) => {
      const monthsAgo = 5 - idx
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1))
      const month = d.toISOString().slice(0, 7)
      for (let i = 0; i < count; i++) {
        const c = costumes[Math.floor(rnd() * costumes.length)]
        const qty = 1 + Math.floor(rnd() * 3)
        const day = 3 + Math.floor(rnd() * 23)
        const size = c.availableSizes[Math.floor(rnd() * c.availableSizes.length)]
        const totals = calcOrder(c, 'Alquiler', qty)
        n += 1
        p += 1
        const id = makeId('RES', n)
        reservations.push(
          this.reservations.create({
            id,
            code: makeReservationCode('Alquiler', d.getUTCFullYear(), 1000 + n),
            operation: 'Alquiler',
            costumeId: c.id,
            clientId: data.clients[(n + i) % data.clients.length].id,
            size,
            quantity: qty,
            sizes: Array(qty).fill(size),
            startDate: `${month}-${pad(day)}T10:00:00`,
            endDate: `${month}-${pad(day + 2)}T18:00:00`,
            status: 'Devuelta',
            rentalAmount: totals.subtotal,
            saleAmount: null,
            depositAmount: totals.deposit,
            advanceAmount: totals.advance,
            totalAmount: totals.total,
            depositStatus: 'Devuelto',
            createdAt: `${month}-${pad(day - 2)}T09:00:00`,
          }),
        )
        payments.push(
          this.payments.create({
            id: makeId('PAG', p),
            code: makeId('PAG', p),
            reservationId: id,
            clientId: data.clients[(n + i) % data.clients.length].id,
            concept: 'Pago de alquiler',
            amount: totals.subtotal,
            method: methods[(n + i) % 3],
            status: 'Pagado',
            date: `${month}-${pad(day)}T10:30:00`,
          }),
        )
      }
    })
    await this.reservations.save(reservations)
    await this.payments.save(payments)
  }
}
