import { Column, Entity, Index, PrimaryColumn } from 'typeorm'
import type { AccessEvent } from '../domain/types'

/** Registro de accesos: usuario, IP, evento (ingreso/salida…), navegador, fecha y hora. */
@Entity('access_logs')
export class AccessLog {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar' })
  username: string

  @Column({ type: 'varchar' })
  ip: string

  @Column({ type: 'varchar' })
  event: AccessEvent

  @Column({ type: 'varchar' })
  browser: string

  @Index()
  @Column({ type: 'varchar' })
  dateTime: string
}
