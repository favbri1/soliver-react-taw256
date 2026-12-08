import { Controller, Get, Param } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { RentalsService } from './rentals.service'

@ApiTags('Alquileres')
@ApiBearerAuth()
@Controller('rentals')
export class RentalsController {
  constructor(private readonly rentals: RentalsService) {}

  @Get()
  @ApiOperation({ summary: 'Alquileres (activos e históricos).' })
  list() {
    return this.rentals.list()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un alquiler.' })
  findOne(@Param('id') id: string) {
    return this.rentals.findById(id)
  }
}
