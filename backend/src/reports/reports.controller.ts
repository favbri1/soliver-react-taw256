import { Controller, Get, Header, StreamableFile } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '../common/auth-user'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { Roles } from '../common/decorators/roles.decorator'
import { ReportsService } from './reports.service'

@ApiTags('Reportes')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Indicadores, alertas y gráficos del panel (datos reales).' })
  dashboard() {
    return this.reports.dashboard()
  }

  @Get('pdf')
  @Roles('Administrador')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'attachment; filename="reporte-soliver.pdf"')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Descarga el reporte de gestión en PDF (Administrador).' })
  async pdf(@CurrentUser() user: AuthUser): Promise<StreamableFile> {
    return new StreamableFile(await this.reports.pdf(user.fullName))
  }
}
