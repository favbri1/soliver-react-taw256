import { Column, Entity, PrimaryColumn } from 'typeorm'

@Entity('password_resets')
export class PasswordReset {
  @PrimaryColumn({ type: 'varchar' })
  id: string

  @Column({ type: 'varchar' })
  userId: string

  /** sha256(sal + código). El código en claro nunca se guarda. */
  @Column({ type: 'varchar' })
  codeHash: string

  @Column({ type: 'varchar' })
  salt: string

  @Column({ type: 'varchar' })
  expiresAt: string

  @Column({ type: 'int', default: 0 })
  tries: number

  @Column({ type: 'varchar', nullable: true })
  usedAt: string | null

  @Column({ type: 'varchar' })
  createdAt: string
}
