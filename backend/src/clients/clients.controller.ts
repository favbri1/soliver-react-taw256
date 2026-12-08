import { Controller, Get, Param } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { ClientsService } from './clients.service'

@ApiTags('Clientes')
@ApiBearerAuth()
@Controller('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  @ApiOperation({ summary: 'Listado de clientes.' })
  list() {
    return this.clients.list()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un cliente.' })
  findOne(@Param('id') id: string) {
    return this.clients.findById(id)
  }
}
