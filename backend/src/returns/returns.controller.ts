import { Body, Controller, Get, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { CreateReturnDto } from './dto/return.dto'
import { ReturnsService } from './returns.service'

@ApiTags('Devoluciones')
@ApiBearerAuth()
@Controller('returns')
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get()
  @ApiOperation({ summary: 'Devoluciones registradas.' })
  list() {
    return this.returns.list()
  }

  @Post()
  @ApiOperation({ summary: 'Registrar una devolución: calcula multa por retraso (Bs. 5 por bloque de 6 h) y por pieza faltante (Bs. 80).' })
  create(@Body() dto: CreateReturnDto) {
    return this.returns.create(dto)
  }
}
