import { Column, Entity, PrimaryColumn } from 'typeorm'
import type { RentalStatus } from '../domain/types'

@Entity('rentals')
export class Rental {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar', unique: true })
  code: string

  @Column({ type: 'varchar' })
  reservationId: string

  @Column({ type: 'varchar' })
  clientId: string

  @Column({ type: 'varchar' })
  costumeId: string

  @Column({ type: 'varchar' })
  size: string

  @Column({ type: 'varchar' })
  pickupAt: string

  @Column({ type: 'varchar' })
  returnDueAt: string

  @Column({ type: 'varchar', default: 'Preparando' })
  status: RentalStatus
}
