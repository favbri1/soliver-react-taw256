import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { canBeSold } from '../domain/pricing'
import { makeId, nextNumber } from '../domain/ids'
import { validateSalePrice } from '../domain/validators'
import type { CostumeCategory, CostumeImage, CostumeStatus } from '../domain/types'
import { Costume, Piece } from '../entities'
import type { CostumeQueryDto, CreateCostumeDto, UpdateCostumeDto } from './dto/costume.dto'

/** Forma de respuesta de la API: idéntica al tipo `Costume` del frontend. */
export interface CostumeView {
  id: string
  code: string
  name: string
  category: CostumeCategory
  description: string
  rentalPrice: number
  deposit: number
  saleAvailable: boolean
  salePrice?: number
  deletedAt: string | null
  availableSizes: string[]
  pieceIds: string[]
  images: CostumeImage[]
  status: CostumeStatus
  featured: boolean
  rating?: number
  totalRentals: number
}

// Imágenes aceptadas: URL http(s), data URL de imagen, o el nombre de un archivo del catálogo (capo1.png).
const IMAGE_RULES = [/^https?:\/\/\S+$/i, /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/, /^[\w.-]+\.(png|jpe?g|webp)$/i]
export const isValidImageUrl = (u: string): boolean => IMAGE_RULES.some((re) => re.test(u))

@Injectable()
export class CostumesService {
  constructor(
    @InjectRepository(Costume) private readonly costumes: Repository<Costume>,
    @InjectRepository(Piece) private readonly pieces: Repository<Piece>,
  ) {}

  /** Catálogo: solo trajes ACTIVOS (los eliminados lógicamente quedan fuera automáticamente). */
  async list(q: CostumeQueryDto = {}): Promise<CostumeView[]> {
    let items = await this.costumes.find()
    if (q.search) {
      const s = q.search.trim().toLowerCase()
      items = items.filter((c) => c.name.toLowerCase().includes(s) || c.code.toLowerCase().includes(s) || c.description.toLowerCase().includes(s))
    }
    if (q.category) items = items.filter((c) => c.category === q.category)
    if (q.size) items = items.filter((c) => c.availableSizes.includes(q.size as string))
    if (q.maxPrice) items = items.filter((c) => c.rentalPrice <= (q.maxPrice as number))
    if (q.onlyAvailable) items = items.filter((c) => c.status === 'Disponible')
    if (q.saleOnly) items = items.filter((c) => canBeSold(c))
    return this.toViews(items.sort((a, b) => a.code.localeCompare(b.code)))
  }

  async featured(): Promise<CostumeView[]> {
    const items = await this.costumes.find()
    return this.toViews(items.filter((c) => c.featured).sort((a, b) => a.code.localeCompare(b.code)))
  }

  /** Para pantallas administrativas: incluye los eliminados (para nombrar reservas antiguas). */
  async listAll(): Promise<CostumeView[]> {
    const items = await this.costumes.find({ withDeleted: true })
    return this.toViews(items.sort((a, b) => a.code.localeCompare(b.code)))
  }

  /** `includeDeleted` permite mostrar el nombre de un traje ya eliminado (historial de reservas). */
  async findById(id: string, includeDeleted = false): Promise<CostumeView> {
    const c = await this.costumes.findOne({ where: { id }, withDeleted: includeDeleted })
    if (!c) throw new NotFoundException({ message: 'Traje no encontrado.' })
    return (await this.toViews([c]))[0]
  }

  async create(dto: CreateCostumeDto): Promise<CostumeView> {
    this.assertValid(dto)
    const all = await this.costumes.find({ withDeleted: true })
    const code = makeId('TR', nextNumber(all.map((c) => c.code)))
    const sale = !!dto.saleAvailable
    const entity = this.costumes.create({
      id: code,
      code,
      name: dto.name.trim(),
      category: dto.category,
      description: dto.description ?? '',
      rentalPrice: dto.rentalPrice,
      deposit: dto.deposit,
      saleAvailable: sale,
      salePrice: sale ? dto.salePrice ?? null : null,
      availableSizes: dto.availableSizes,
      images: dto.images,
      status: dto.status ?? 'Disponible',
      featured: dto.featured ?? false,
      rating: null,
      totalRentals: 0,
    })
    return (await this.toViews([await this.costumes.save(entity)]))[0]
  }

  async update(id: string, dto: UpdateCostumeDto): Promise<CostumeView> {
    const current = await this.costumes.findOne({ where: { id } })
    if (!current) throw new NotFoundException({ message: 'Traje no encontrado.' })
    // Se valida el traje resultante (lo que ya había + los cambios).
    const merged = {
      name: dto.name ?? current.name,
      rentalPrice: dto.rentalPrice ?? current.rentalPrice,
      deposit: dto.deposit ?? current.deposit,
      saleAvailable: dto.saleAvailable ?? current.saleAvailable,
      salePrice: dto.salePrice ?? current.salePrice ?? undefined,
      images: dto.images ?? current.images,
      availableSizes: dto.availableSizes ?? current.availableSizes,
    }
    this.assertValid(merged)

    Object.assign(current, {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.rentalPrice !== undefined && { rentalPrice: dto.rentalPrice }),
      ...(dto.deposit !== undefined && { deposit: dto.deposit }),
      ...(dto.availableSizes !== undefined && { availableSizes: dto.availableSizes }),
      ...(dto.images !== undefined && { images: dto.images }),
      ...(dto.status !== undefined && { status: dto.status }),
      ...(dto.featured !== undefined && { featured: dto.featured }),
      saleAvailable: merged.saleAvailable,
      // Si pasa a "solo alquiler" se descarta el precio de venta.
      salePrice: merged.saleAvailable ? merged.salePrice ?? null : null,
    })
    return (await this.toViews([await this.costumes.save(current)]))[0]
  }

  /** ELIMINACIÓN LÓGICA: llena deletedAt; el registro y su historial se conservan. */
  async remove(id: string): Promise<{ ok: true }> {
    const current = await this.costumes.findOne({ where: { id } })
    if (!current) throw new NotFoundException({ message: 'Traje no encontrado.' })
    await this.costumes.softDelete({ id })
    return { ok: true }
  }

  // ------------------------------------------------------------------ helpers
  private assertValid(c: {
    name: string
    rentalPrice: number
    saleAvailable?: boolean
    salePrice?: number
    images: { url: string }[]
    availableSizes: string[]
  }): void {
    if (c.saleAvailable) {
      const err = validateSalePrice(c.salePrice ?? 0, c.rentalPrice)
      if (err) throw new BadRequestException({ field: 'salePrice', message: err })
    }
    if (c.images.length === 0 || c.images.some((i) => !isValidImageUrl(i.url))) {
      throw new BadRequestException({ field: 'images', message: 'Cada imagen debe ser una URL http(s), una imagen en base64 o un archivo del catálogo.' })
    }
    if (c.availableSizes.length === 0) throw new BadRequestException({ field: 'availableSizes', message: 'Selecciona al menos una talla.' })
  }

  private async toViews(items: Costume[]): Promise<CostumeView[]> {
    const pieces = await this.pieces.find()
    const byCostume = new Map<string, string[]>()
    for (const p of pieces) byCostume.set(p.costumeId, [...(byCostume.get(p.costumeId) ?? []), p.id])
    return items.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      category: c.category,
      description: c.description,
      rentalPrice: c.rentalPrice,
      deposit: c.deposit,
      saleAvailable: c.saleAvailable,
      ...(c.salePrice !== null && c.salePrice !== undefined ? { salePrice: c.salePrice } : {}),
      deletedAt: c.deletedAt ? new Date(c.deletedAt).toISOString() : null,
      availableSizes: c.availableSizes,
      pieceIds: (byCostume.get(c.id) ?? []).sort(),
      images: c.images,
      status: c.status,
      featured: c.featured,
      ...(c.rating !== null && c.rating !== undefined ? { rating: c.rating } : {}),
      totalRentals: c.totalRentals,
    }))
  }
}
