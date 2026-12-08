import { Body, Controller, Get, Param, Patch } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { IsIn, IsString } from 'class-validator'
import { Public } from '../common/decorators/public.decorator'
import { COSTUME_STATUSES } from '../domain/types'
import { InventoryService } from './inventory.service'

export class UpdatePieceStatusDto {
  /** Disponible, Reservado, Alquilado, Limpieza, Reparacion, Danado o Extraviado. */
  @IsString()
  @IsIn([...COSTUME_STATUSES])
  status: string
}

@ApiTags('Inventario')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Public()
  @Get('pieces/by-costume/:costumeId')
  @ApiOperation({ summary: 'Piezas que componen un traje (público: se muestra en el detalle).' })
  byCostume(@Param('costumeId') costumeId: string) {
    return this.inventory.piecesByCostume(costumeId)
  }

  @ApiBearerAuth()
  @Get('pieces')
  @ApiOperation({ summary: 'Todas las piezas del inventario.' })
  all() {
    return this.inventory.allPieces()
  }

  @ApiBearerAuth()
  @Get('distribution')
  @ApiOperation({ summary: 'Distribución de trajes por estado.' })
  distribution() {
    return this.inventory.distribution()
  }

  @ApiBearerAuth()
  @Patch('pieces/:id')
  @ApiOperation({ summary: 'Cambiar el estado de una pieza.' })
  setStatus(@Param('id') id: string, @Body() dto: UpdatePieceStatusDto) {
    return this.inventory.setPieceStatus(id, dto.status)
  }
}
