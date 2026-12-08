import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Public } from '../common/decorators/public.decorator'
import { AvailabilityQueryDto, CreateReservationDto, UpdateReservationStatusDto } from './dto/reservation.dto'
import { ReservationsService } from './reservations.service'

@ApiTags('Reservas')
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Public()
  @Get('availability')
  @ApiOperation({ summary: 'Consulta pública de disponibilidad de un traje en un rango de fechas (solo alquiler).' })
  availability(@Query() q: AvailabilityQueryDto) {
    return this.reservations.checkAvailability(q.costumeId, q.startDate, q.endDate)
  }

  @Public()
  @Post()
  @ApiOperation({
    summary: 'Crear una reserva de alquiler o un pedido de compra (público, sin cuenta). Los importes los calcula el servidor.',
  })
  create(@Body() dto: CreateReservationDto) {
    return this.reservations.create(dto)
  }

  @Public()
  @Get('by-code/:code')
  @ApiOperation({ summary: 'Consulta pública por código (SOL-… alquiler, VTA-… compra). Solo expone el nombre abreviado del cliente.' })
  byCode(@Param('code') code: string) {
    return this.reservations.publicView(code)
  }

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'Listado de reservas y pedidos de compra.' })
  list() {
    return this.reservations.list()
  }

  @ApiBearerAuth()
  @Get('by-costume/:costumeId')
  @ApiOperation({ summary: 'Reservas de alquiler de un traje (calendario).' })
  byCostume(@Param('costumeId') costumeId: string) {
    return this.reservations.byCostume(costumeId)
  }

  @ApiBearerAuth()
  @Patch(':id/status')
  @ApiOperation({ summary: 'Cambiar el estado de una reserva.' })
  setStatus(@Param('id') id: string, @Body() dto: UpdateReservationStatusDto) {
    return this.reservations.setStatus(id, dto.status)
  }
}
