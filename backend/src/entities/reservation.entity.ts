import { Column, Entity, Index, PrimaryColumn } from 'typeorm'
import type { DepositStatus, OperationType, ReservationStatus } from '../domain/types'
import { numericTransformer } from './transformers'

/** Reserva de alquiler o pedido de compra. Las fechas se guardan como texto ISO (igual que el contrato del frontend). */
@Entity('reservations')
export class Reservation {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar', unique: true })
  code: string

  @Column({ type: 'varchar', default: 'Alquiler' })
  operation: OperationType

  @Index()
  @Column({ type: 'varchar' })
  costumeId: string

  @Index()
  @Column({ type: 'varchar' })
  clientId: string

  @Column({ type: 'varchar' })
  size: string

  @Column({ type: 'int', default: 1 })
  quantity: number

  @Column({ type: 'jsonb', default: () => "'[]'" })
  sizes: string[]

  @Column({ type: 'varchar' })
  startDate: string

  @Column({ type: 'varchar' })
  endDate: string

  @Column({ type: 'varchar', default: 'Pendiente' })
  status: ReservationStatus

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  rentalAmount: number

  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  saleAmount: number | null

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  depositAmount: number

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  advanceAmount: number

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  totalAmount: number

  @Column({ type: 'varchar', default: 'Pendiente' })
  depositStatus: DepositStatus

  @Index()
  @Column({ type: 'varchar' })
  createdAt: string
}
