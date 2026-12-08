import { Body, Controller, Get, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { CreatePaymentDto } from './dto/payment.dto'
import { PaymentsService } from './payments.service'

@ApiTags('Pagos')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'Pagos registrados.' })
  list() {
    return this.payments.list()
  }

  @Post()
  @ApiOperation({ summary: 'Registrar un pago asociado a una reserva.' })
  create(@Body() dto: CreatePaymentDto) {
    return this.payments.create(dto)
  }
}
