import { Column, DeleteDateColumn, Entity, PrimaryColumn } from 'typeorm'
import type { CostumeCategory, CostumeImage, CostumeStatus } from '../domain/types'
import { numericTransformer } from './transformers'

@Entity('costumes')
export class Costume {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar', unique: true })
  code: string

  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar' })
  category: CostumeCategory

  @Column({ type: 'text', default: '' })
  description: string

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  rentalPrice: number

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  deposit: number

  /** true = se alquila y también se vende. */
  @Column({ type: 'boolean', default: false })
  saleAvailable: boolean

  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true, transformer: numericTransformer })
  salePrice: number | null

  @Column({ type: 'jsonb', default: () => "'[]'" })
  availableSizes: string[]

  @Column({ type: 'jsonb', default: () => "'[]'" })
  images: CostumeImage[]

  @Column({ type: 'varchar', default: 'Disponible' })
  status: CostumeStatus

  @Column({ type: 'boolean', default: false })
  featured: boolean

  @Column({ type: 'numeric', precision: 3, scale: 1, nullable: true, transformer: numericTransformer })
  rating: number | null

  @Column({ type: 'int', default: 0 })
  totalRentals: number

  /** Eliminación LÓGICA: al eliminar se llena esta fecha y TypeORM oculta el registro de las consultas normales. */
  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null
}
