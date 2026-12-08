import { Controller, Get } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Roles } from '../common/decorators/roles.decorator'
import { AuditService } from './audit.service'

@ApiTags('Auditoría')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('access-log')
  @Roles('Administrador')
  @ApiOperation({ summary: 'Log de accesos (usuario, IP, evento, navegador, fecha y hora). Solo Administrador.' })
  accessLog() {
    return this.audit.list()
  }
}
