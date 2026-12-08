import { Column, Entity, PrimaryColumn } from 'typeorm'
import type { UserRole } from '../domain/types'

@Entity('users')
export class User {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar' })
  fullName: string

  /** Siempre en minúsculas. */
  @Column({ type: 'varchar', unique: true })
  username: string

  /** Siempre en minúsculas. */
  @Column({ type: 'varchar', unique: true })
  email: string

  @Column({ type: 'varchar' })
  role: UserRole

  /** Hash bcrypt de la contraseña. La contraseña en texto plano NUNCA se guarda. */
  @Column({ type: 'varchar' })
  passwordHash: string

  @Column({ type: 'varchar' })
  createdAt: string
}
