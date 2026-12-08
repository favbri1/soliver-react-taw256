import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { buildDashboard } from '../domain/dashboard'
import type { DashboardStats } from '../domain/types'
import { Costume, Payment, Piece, Rental, Reservation } from '../entities'
import { buildReportPdf } from '../pdf/report-pdf'

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Costume) private readonly costumes: Repository<Costume>,
    @InjectRepository(Piece) private readonly pieces: Repository<Piece>,
    @InjectRepository(Reservation) private readonly reservations: Repository<Reservation>,
    @InjectRepository(Rental) private readonly rentals: Repository<Rental>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
  ) {}

  /** Indicadores, gráficos y alertas calculados con los datos reales de la base. */
  async dashboard(now: Date = new Date()): Promise<DashboardStats> {
    const [active, all, pieces, reservations, rentals, payments] = await Promise.all([
      this.costumes.find(),
      this.costumes.find({ withDeleted: true }),
      this.pieces.find(),
      this.reservations.find(),
      this.rentals.find(),
      this.payments.find(),
    ])
    return buildDashboard({ costumes: active, allCostumes: all, pieces, reservations, rentals, payments }, now)
  }

  /** Reporte de gestión en PDF (mismo generador que el frontend, ahora en el servidor). */
  async pdf(generatedBy: string, now: Date = new Date()): Promise<Buffer> {
    const stats = await this.dashboard(now)
    const bytes = buildReportPdf(stats, { scenarioLabel: 'Datos en tiempo real', generatedBy, generatedAt: now })
    return Buffer.from(bytes)
  }
}
