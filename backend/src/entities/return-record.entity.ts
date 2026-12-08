import { Column, Entity, PrimaryColumn } from 'typeorm'
import type { ReturnCondition } from '../domain/types'
import { numericTransformer } from './transformers'

@Entity('returns')
export class ReturnRecord {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar', unique: true })
  code: string

  @Column({ type: 'varchar' })
  rentalId: string

  @Column({ type: 'varchar' })
  returnedAt: string

  @Column({ type: 'varchar' })
  condition: ReturnCondition

  @Column({ type: 'jsonb', default: () => "'[]'" })
  missingPieceIds: string[]

  @Column({ type: 'text', default: '' })
  damageNotes: string

  @Column({ type: 'int', default: 0 })
  lateHours: number

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  lateFee: number

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  missingFee: number

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numericTransformer })
  totalFee: number

  @Column({ type: 'text', default: '' })
  observations: string
}
