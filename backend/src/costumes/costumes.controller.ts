import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { Public } from '../common/decorators/public.decorator'
import { Roles } from '../common/decorators/roles.decorator'
import { CostumesService } from './costumes.service'
import { CostumeQueryDto, CreateCostumeDto, UpdateCostumeDto } from './dto/costume.dto'

@ApiTags('Trajes')
@Controller('costumes')
export class CostumesController {
  constructor(private readonly costumes: CostumesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Catálogo público de trajes activos, con filtros (búsqueda, categoría, talla, precio, solo venta).' })
  list(@Query() q: CostumeQueryDto) {
    return this.costumes.list(q)
  }

  @Public()
  @Get('featured')
  @ApiOperation({ summary: 'Trajes destacados.' })
  featured() {
    return this.costumes.featured()
  }

  @ApiBearerAuth()
  @Get('admin/all')
  @ApiOperation({ summary: 'Todos los trajes, incluidos los eliminados lógicamente (para pantallas administrativas).' })
  listAll() {
    return this.costumes.listAll()
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un traje. Con includeDeleted=true también devuelve trajes eliminados (historial).' })
  @ApiQuery({ name: 'includeDeleted', required: false, type: Boolean })
  findOne(@Param('id') id: string, @Query('includeDeleted') includeDeleted?: string) {
    return this.costumes.findById(id, includeDeleted === 'true')
  }

  @ApiBearerAuth()
  @Roles('Administrador')
  @Post()
  @ApiOperation({ summary: 'Crear traje (Administrador). Modalidad: solo alquiler, o alquiler y venta con precio de venta mayor al de alquiler.' })
  create(@Body() dto: CreateCostumeDto) {
    return this.costumes.create(dto)
  }

  @ApiBearerAuth()
  @Roles('Administrador')
  @Patch(':id')
  @ApiOperation({ summary: 'Editar traje (Administrador).' })
  update(@Param('id') id: string, @Body() dto: UpdateCostumeDto) {
    return this.costumes.update(id, dto)
  }

  @ApiBearerAuth()
  @Roles('Administrador')
  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar traje: eliminación LÓGICA (se conserva el registro y su historial).' })
  remove(@Param('id') id: string) {
    return this.costumes.remove(id)
  }
}
