// Herramientas del asistente: usan los MISMOS servicios que el resto de la aplicación, así funcionan igual
// con el backend (VITE_API_URL) o con los datos de ejemplo.
import type { AssistantTools } from './engine'
import { costumeService } from '@/services/costume.service'
import { inventoryService } from '@/services/inventory.service'
import { reservationService } from '@/services/reservation.service'

export const serviceTools: AssistantTools = {
  getCatalog: () => costumeService.getCostumes(),
  // Incluye trajes eliminados: una reserva antigua puede referirse a ellos.
  getCostume: (id) => costumeService.getCostumeById(id, { includeDeleted: true }),
  getPieces: async (id) => (await inventoryService.getPiecesByCostume(id)).map((p) => ({ name: p.name, critical: p.critical })),
  checkAvailability: async (q) => ({ available: (await reservationService.checkAvailability(q)).available }),
  // Consulta pública por código: solo devuelve el nombre abreviado del cliente.
  getReservation: (code) => reservationService.getPublicView(code),
}
