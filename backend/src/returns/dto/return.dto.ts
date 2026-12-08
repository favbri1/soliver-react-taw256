import { ArrayMaxSize, IsArray, IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator'

export class CreateReturnDto {
  @IsString()
  @MaxLength(30)
  rentalId: string

  /** Fecha y hora real de devolución (ISO 8601). Por defecto, ahora. */
  @IsOptional()
  @IsISO8601()
  returnedAt?: string

  /** Ids de las piezas que no se devolvieron. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  missingPieceIds?: string[]

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  damageNotes?: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observations?: string
}
