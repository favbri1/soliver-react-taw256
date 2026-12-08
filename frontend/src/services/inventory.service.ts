import type {
  Costume,
  CostumeCategory,
  CostumeImage,
  CostumeStatus,
  InventoryDistribution,
  Piece,
} from '@/types'
import { costumes as mockCostumes } from '@/mocks/costumes'
import { pieces as mockPieces, getPiecesByCostume } from '@/mocks/pieces'
import { isCostumeActive } from '@/utils/costume'
import { delay } from '@/utils/async'
import { API_ENABLED, ApiError, http } from '@/lib/api'

// Reemplazar por:
//   GET    /api/inventory/costumes
//   GET    /api/inventory/pieces/:costumeId
//   PATCH  /api/inventory/pieces/:pieceId
//   POST   /api/inventory/costumes        -> createCostume
//   PATCH  /api/inventory/costumes/:id    -> updateCostume
//   DELETE /api/inventory/costumes/:id    -> deleteCostume (borrado LÓGICO: deleted_at)

// ⚠️ IMPORTANTE (mientras no exista backend):
// createCostume / updateCostume / deleteCostume (lógico) mutan el arreglo `mockCostumes`
// que vive EN MEMORIA. Los cambios se ven en todo el frontend (catálogo público,
// panel admin, detalle) mientras la pestaña siga abierta, pero SE PIERDEN al
// recargar la página (F5), porque no hay persistencia real todavía.

/** Datos que el formulario de admin envía para crear un traje. */
export interface CostumeInput {
  name: string
  category: CostumeCategory
  description?: string
  rentalPrice: number
  deposit: number
  /** true = se alquila y también se vende; false = solo alquiler. */
  saleAvailable?: boolean
  /** Precio de venta (obligatorio si saleAvailable; mayor al de alquiler). */
  salePrice?: number
  availableSizes: string[]
  images: CostumeImage[]
  status?: CostumeStatus
}

/** Siguiente código correlativo tipo TR-0xx, basado en los que ya existen. */
function nextCostumeCode(): string {
  const numbers = mockCostumes
    .map((c) => Number(c.code.replace(/\D/g, '')))
    .filter((n) => !Number.isNaN(n))
  const max = numbers.length ? Math.max(...numbers) : 0
  return `TR-${String(max + 1).padStart(3, '0')}`
}

/** La API solo acepta estos campos (rechaza cualquier otro): se envían únicamente los definidos. */
function toApiBody(input: Partial<CostumeInput>): Record<string, unknown> {
  const allowed = ['name', 'category', 'description', 'rentalPrice', 'deposit', 'saleAvailable', 'salePrice', 'availableSizes', 'images', 'status'] as const
  const body: Record<string, unknown> = {}
  for (const k of allowed) if (input[k] !== undefined) body[k] = input[k]
  // Al pasar a "solo alquiler" no se envía precio de venta.
  if (body.saleAvailable === false) delete body.salePrice
  return body
}

export const inventoryService = {
  async getCostumes(): Promise<Costume[]> {
    if (API_ENABLED) return http<Costume[]>('GET', '/costumes')
    // Eliminación lógica: solo los trajes activos.
    return delay(mockCostumes.filter(isCostumeActive), 220)
  },

  async getPiecesByCostume(costumeId: string): Promise<Piece[]> {
    if (API_ENABLED) return http<Piece[]>('GET', `/inventory/pieces/by-costume/${encodeURIComponent(costumeId)}`)
    return delay(getPiecesByCostume(costumeId), 150)
  },

  async isSetComplete(costumeId: string): Promise<boolean> {
    const pieces = API_ENABLED ? await http<Piece[]>('GET', `/inventory/pieces/by-costume/${encodeURIComponent(costumeId)}`) : getPiecesByCostume(costumeId)
    const criticalOccupied = pieces.some((p) => p.critical && p.status !== 'Disponible')
    return delay(!criticalOccupied, 100)
  },

  async getDistribution(): Promise<InventoryDistribution[]> {
    if (API_ENABLED) return http<InventoryDistribution[]>('GET', '/inventory/distribution')
    const statuses: CostumeStatus[] = [
      'Disponible',
      'Reservado',
      'Alquilado',
      'Limpieza',
      'Reparacion',
      'Danado',
      'Extraviado',
    ]
    const dist = statuses
      .map((status) => ({ status, count: mockCostumes.filter((c) => isCostumeActive(c) && c.status === status).length }))
      .filter((d) => d.count > 0)
    return delay(dist, 180)
  },

  async getAllPieces(): Promise<Piece[]> {
    if (API_ENABLED) return http<Piece[]>('GET', '/inventory/pieces')
    return delay([...mockPieces], 180)
  },

  // ---------------- CRUD en memoria (sin backend) ----------------

  async createCostume(input: CostumeInput): Promise<Costume> {
    if (API_ENABLED) return http<Costume>('POST', '/costumes', toApiBody(input))
    const code = nextCostumeCode()
    const costume: Costume = {
      id: code,
      code,
      name: input.name,
      category: input.category,
      description: input.description ?? '',
      rentalPrice: input.rentalPrice,
      deposit: input.deposit,
      saleAvailable: !!input.saleAvailable,
      salePrice: input.saleAvailable ? input.salePrice : undefined,
      availableSizes: input.availableSizes,
      pieceIds: [], // sin backend no generamos piezas para trajes nuevos
      images: input.images,
      status: input.status ?? 'Disponible',
    }
    mockCostumes.push(costume)
    return delay(costume, 300)
  },

  async updateCostume(id: string, changes: Partial<CostumeInput>): Promise<Costume | undefined> {
    if (API_ENABLED) return http<Costume>('PATCH', `/costumes/${encodeURIComponent(id)}`, toApiBody(changes))
    const index = mockCostumes.findIndex((c) => c.id === id)
    // No se puede editar un traje ya eliminado lógicamente.
    if (index === -1 || !isCostumeActive(mockCostumes[index])) return delay(undefined, 200)
    const updated: Costume = { ...mockCostumes[index], ...changes }
    // Si pasa a ser solo de alquiler, se descarta el precio de venta.
    if (!updated.saleAvailable) {
      updated.saleAvailable = false
      updated.salePrice = undefined
    }
    mockCostumes[index] = updated
    return delay(updated, 300)
  },

  async deleteCostume(id: string): Promise<boolean> {
    if (API_ENABLED) {
      try {
        await http('DELETE', `/costumes/${encodeURIComponent(id)}`)
        return true
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return false
        throw e
      }
    }
    const index = mockCostumes.findIndex((c) => c.id === id)
    if (index === -1 || !isCostumeActive(mockCostumes[index])) return delay(false, 200)
    // ELIMINACIÓN LÓGICA: el registro NO se borra del arreglo; solo se marca con
    // la fecha de eliminación. Así se conserva el historial (reservas y alquileres
    // que referencian este traje) y, con backend, se podría restaurar.
    mockCostumes[index] = { ...mockCostumes[index], deletedAt: new Date().toISOString() }
    return delay(true, 300)
  },
}
