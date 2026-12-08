import { Column, Entity, PrimaryColumn } from 'typeorm'
import type { PaymentMethod, PaymentStatus } from '../domain/types'
import { numericTransformer } from './transformers'

@Entity('payments')
export class Payment {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar', unique: true })
  code: string

  @Column({ type: 'varchar' })
  reservationId: string

  @Column({ type: 'varchar' })
  clientId: string

  @Column({ type: 'varchar' })
  concept: string

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  amount: number

  @Column({ type: 'varchar' })
  method: PaymentMethod

  @Column({ type: 'varchar', default: 'Pagado' })
  status: PaymentStatus

  @Column({ type: 'varchar' })
  date: string
}
