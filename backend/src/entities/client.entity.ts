import { Column, Entity, PrimaryColumn } from 'typeorm'
import type { ClientStatus } from '../domain/types'

@Entity('clients')
export class Client {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar' })
  phone: string

  @Column({ type: 'varchar', default: '' })
  email: string

  @Column({ type: 'varchar', default: '' })
  documentId: string

  @Column({ type: 'int', default: 0 })
  totalRentals: number

  @Column({ type: 'varchar', default: 'Nuevo' })
  status: ClientStatus

  /** Fecha de alta 'YYYY-MM-DD'. */
  @Column({ type: 'varchar' })
  since: string
}
