import { Column, Entity, Index, PrimaryColumn } from 'typeorm'
import type { PieceStatus } from '../domain/types'

@Entity('pieces')
export class Piece {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar' })
  name: string

  @Index()
  @Column({ type: 'varchar' })
  costumeId: string

  @Column({ type: 'boolean', default: true })
  critical: boolean

  @Column({ type: 'varchar', default: 'Disponible' })
  status: PieceStatus
}
