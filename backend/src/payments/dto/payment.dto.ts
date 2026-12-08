import { IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import { PAYMENT_METHODS, type PaymentMethod, type PaymentStatus } from '../../domain/types'

export class CreatePaymentDto {
  @IsString()
  @MaxLength(30)
  reservationId: string

  @IsString()
  @MaxLength(100)
  concept: string

  /** Monto en Bs. (mayor a 0). */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10_000_000)
  amount: number

  @IsIn([...PAYMENT_METHODS])
  method: PaymentMethod

  @IsOptional()
  @IsIn(['Pendiente', 'Pagado', 'Parcial', 'Reembolsado'])
  status?: PaymentStatus
}
