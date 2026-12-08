import { PartialType } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { CATEGORIES, COSTUME_STATUSES, type CostumeCategory, type CostumeStatus } from '../../domain/types'

export class CostumeImageDto {
  /** URL http(s), data URL de imagen (png/jpeg/webp) o nombre de un archivo del catálogo (ej. capo1.png). */
  @IsString()
  @MaxLength(2_000_000)
  url: string

  @IsString()
  @MaxLength(200)
  alt: string
}

export class CreateCostumeDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name: string

  @IsIn([...CATEGORIES])
  category: CostumeCategory

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  /** Precio de alquiler (Bs.). */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1_000_000)
  rentalPrice: number

  /** Depósito de garantía (Bs.). */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  deposit: number

  /** true = el traje se alquila y también se vende; false/omitido = solo alquiler. */
  @IsOptional()
  @IsBoolean()
  saleAvailable?: boolean

  /** Precio de venta (Bs.). Obligatorio si saleAvailable; SIEMPRE mayor al de alquiler. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Max(10_000_000)
  salePrice?: number

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(5, { each: true })
  availableSizes: string[]

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => CostumeImageDto)
  images: CostumeImageDto[]

  @IsOptional()
  @IsIn([...COSTUME_STATUSES])
  status?: CostumeStatus

  @IsOptional()
  @IsBoolean()
  featured?: boolean
}

export class UpdateCostumeDto extends PartialType(CreateCostumeDto) {}

export class CostumeQueryDto {
  /** Texto a buscar en nombre, código o descripción. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string

  @IsOptional()
  @IsIn([...CATEGORIES])
  category?: CostumeCategory

  /** Talla disponible (S, M, L…). */
  @IsOptional()
  @IsString()
  @MaxLength(5)
  size?: string

  /** Precio máximo de alquiler. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number

  /** true = solo trajes con estado Disponible. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  onlyAvailable?: boolean

  /** true = solo trajes que también se pueden comprar. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  saleOnly?: boolean
}
