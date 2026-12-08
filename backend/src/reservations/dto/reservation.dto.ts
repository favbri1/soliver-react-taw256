import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { RESERVATION_STATUSES, type OperationType, type ReservationStatus } from '../../domain/types'

export class ReservationClientDto {
  @IsString()
  @MaxLength(80)
  name: string

  @IsString()
  @MaxLength(20)
  phone: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  email?: string
}

export class CreateReservationDto {
  @IsString()
  @MaxLength(30)
  costumeId: string

  /** 'Alquiler' (por defecto) o 'Venta'. La venta solo existe en trajes con precio de venta. */
  @IsOptional()
  @IsIn(['Alquiler', 'Venta'])
  operation?: OperationType

  /** Cantidad de trajes (1 a 20). */
  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number

  /** Una talla por cada unidad (su largo debe ser igual a `quantity`). */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  sizes: string[]

  /** Inicio del alquiler (ISO 8601). Se ignora en ventas. */
  @IsOptional()
  @IsISO8601()
  startDate?: string

  /** Devolución (ISO 8601). Se ignora en ventas. */
  @IsOptional()
  @IsISO8601()
  endDate?: string

  @ValidateNested()
  @Type(() => ReservationClientDto)
  client: ReservationClientDto
}

export class AvailabilityQueryDto {
  @IsString()
  costumeId: string

  @IsISO8601()
  startDate: string

  @IsISO8601()
  endDate: string
}

export class UpdateReservationStatusDto {
  @IsIn([...RESERVATION_STATUSES])
  status: ReservationStatus
}
