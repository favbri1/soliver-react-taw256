import { Column, Entity, PrimaryColumn } from 'typeorm'
import { bigintTransformer } from './transformers'

/** Intentos fallidos de login por usuario (también para usuarios que no existen, así no se revela cuáles existen). */
@Entity('login_attempts')
export class LoginAttempt {
  @PrimaryColumn({ type: 'varchar' })
  key: string

  @Column({ type: 'int', default: 0 })
  attempts: number

  @Column({ type: 'bigint', nullable: true, transformer: bigintTransformer })
  lockedUntil: number | null
}
