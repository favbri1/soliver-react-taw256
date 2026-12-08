import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { User } from '../entities'
import { makeId, nextNumber } from '../domain/ids'
import type { UserRole } from '../domain/types'

export type PublicUser = Omit<User, 'passwordHash'>

export const toPublicUser = (u: User): PublicUser => {
  const { passwordHash: _hash, ...rest } = u
  return rest
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  /** Busca por usuario o correo (sin distinguir mayúsculas). */
  findByIdentifier(identifier: string): Promise<User | null> {
    const key = identifier.trim().toLowerCase()
    return this.repo.findOne({ where: [{ username: key }, { email: key }] })
  }

  findByUsername(username: string): Promise<User | null> {
    return this.repo.findOne({ where: { username: username.trim().toLowerCase() } })
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email: email.trim().toLowerCase() } })
  }

  findById(id: string): Promise<User | null> {
    return this.repo.findOne({ where: { id } })
  }

  count(): Promise<number> {
    return this.repo.count()
  }

  async create(input: { fullName: string; username: string; email: string; passwordHash: string; role: UserRole }): Promise<User> {
    const all = await this.repo.find()
    const user = this.repo.create({
      id: makeId('USR', nextNumber(all.map((u) => u.id))),
      fullName: input.fullName,
      username: input.username.trim().toLowerCase(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      passwordHash: input.passwordHash,
      createdAt: new Date().toISOString(),
    })
    return this.repo.save(user)
  }

  async setPasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.repo.update({ id }, { passwordHash })
  }
}
