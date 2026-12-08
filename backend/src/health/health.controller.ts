import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { DataSource } from 'typeorm'
import { Public } from '../common/decorators/public.decorator'

@ApiTags('Salud')
@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  /** Liveness: el proceso responde (no depende de la base de datos). */
  @Public()
  @Get('live')
  @ApiOperation({ summary: 'Liveness: la API está viva.' })
  live() {
    return { status: 'ok' }
  }

  /** Readiness: la API puede atender (la base de datos responde). */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Readiness: la API y la base de datos responden.' })
  async ready() {
    try {
      await this.dataSource.query('SELECT 1')
      return { status: 'ok', db: 'up', time: new Date().toISOString() }
    } catch {
      throw new ServiceUnavailableException({ status: 'error', db: 'down' })
    }
  }
}
