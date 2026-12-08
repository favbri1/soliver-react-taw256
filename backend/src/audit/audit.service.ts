import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { AccessLog } from '../entities'
import { randomHex } from '../domain/hash'
import type { AccessEvent } from '../domain/types'
import type { ClientContext } from '../common/http/client-info'

@Injectable()
export class AuditService {
  /** Contador creciente: desempata eventos registrados en el mismo milisegundo. */
  private seq = 0

  constructor(@InjectRepository(AccessLog) private readonly logs: Repository<AccessLog>) {}

  /** Registra un evento de acceso: usuario, IP, evento, navegador, fecha y hora. */
  async log(username: string, event: AccessEvent, ctx: ClientContext): Promise<void> {
    await this.logs.save(
      this.logs.create({
        id: `LOG-${Date.now()}-${String(++this.seq % 1_000_000).padStart(6, '0')}-${randomHex(2)}`,
        username: username.slice(0, 100),
        ip: ctx.ip,
        event,
        browser: ctx.browser,
        dateTime: new Date(Date.now()).toISOString(),
      }),
    )
  }

  /** Más recientes primero. */
  async list(limit = 500): Promise<AccessLog[]> {
    const all = await this.logs.find()
    // Más recientes primero; si coinciden en el milisegundo, gana el registrado después (id creciente).
    return all.sort((a, b) => b.dateTime.localeCompare(a.dateTime) || b.id.localeCompare(a.id)).slice(0, limit)
  }
}
