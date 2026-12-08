import type { Costume, CostumeCategory } from '@/types'
import { costumes as mockCostumes } from '@/mocks/costumes'
import { isCostumeActive } from '@/utils/costume'
import { canBeSold } from '@/utils/pricing'
import { delay } from '@/utils/async'
import { API_ENABLED, ApiError, http, qs } from '@/lib/api'

// ------------------------------------------------------------
// Modo dual: con VITE_API_URL se consulta la API (GET /costumes, /costumes/:id…);
// sin esa variable se usan los datos de ejemplo en memoria. Las vistas no cambian.
// ------------------------------------------------------------

export interface CostumeFilters {
  category?: CostumeCategory | 'Todas'
  size?: string | 'Todas'
  search?: string
  onlyAvailable?: boolean
  maxPrice?: number
  /** Solo trajes que también se pueden comprar. */
  saleOnly?: boolean
}

export const costumeService = {
  async getCostumes(filters: CostumeFilters = {}): Promise<Costume[]> {
    if (API_ENABLED) {
      return http<Costume[]>(
        'GET',
        '/costumes' +
          qs({
            search: filters.search,
            category: filters.category && filters.category !== 'Todas' ? filters.category : undefined,
            size: filters.size && filters.size !== 'Todas' ? filters.size : undefined,
            maxPrice: filters.maxPrice,
            onlyAvailable: filters.onlyAvailable ? true : undefined,
            saleOnly: filters.saleOnly ? true : undefined,
          }),
      )
    }
    // Eliminación lógica: los trajes eliminados no aparecen en el catálogo.
    let result = mockCostumes.filter(isCostumeActive)

    if (filters.category && filters.category !== 'Todas') {
      result = result.filter((c) => c.category === filters.category)
    }
    if (filters.size && filters.size !== 'Todas') {
      result = result.filter((c) => c.availableSizes.includes(filters.size!))
    }
    if (filters.search) {
      const q = filters.search.toLowerCase()
      result = result.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
    }
    if (filters.onlyAvailable) {
      result = result.filter((c) => c.status === 'Disponible')
    }
    if (filters.saleOnly) {
      result = result.filter(canBeSold)
    }
    if (filters.maxPrice) {
      result = result.filter((c) => c.rentalPrice <= filters.maxPrice!)
    }

    return delay(result, 220)
  },

  /**
   * Por defecto NO devuelve trajes eliminados (el detalle público y la reserva
   * no deben abrirse para un traje dado de baja). El historial de reservas usa
   * `includeDeleted: true` para seguir mostrando el nombre del traje.
   */
  async getCostumeById(id: string, options: { includeDeleted?: boolean } = {}): Promise<Costume | undefined> {
    if (API_ENABLED) {
      try {
        return await http<Costume>('GET', `/costumes/${encodeURIComponent(id)}${qs({ includeDeleted: options.includeDeleted ? true : undefined })}`)
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return undefined
        throw e
      }
    }
    const found = mockCostumes.find((c) => c.id === id)
    const visible = found && (options.includeDeleted || isCostumeActive(found)) ? found : undefined
    return delay(visible, 180)
  },

  /** Todos los trajes, incluidos los eliminados lógicamente (para mostrar nombres en el historial). */
  async getAllCostumes(): Promise<Costume[]> {
    if (API_ENABLED) return http<Costume[]>('GET', '/costumes/admin/all')
    return delay([...mockCostumes], 150)
  },

  async getFeatured(): Promise<Costume[]> {
    if (API_ENABLED) return http<Costume[]>('GET', '/costumes/featured')
    return delay(mockCostumes.filter((c) => c.featured && isCostumeActive(c)), 180)
  },
}
