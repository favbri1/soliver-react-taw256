// Tipos de dominio compartidos. Coinciden con el contrato que ya usa el frontend
// (src/types/index.ts), para que las respuestas de la API sean idénticas a los datos de ejemplo.

export const CATEGORIES = ['Varon-Tropa', 'Macho-Caporal', 'China-Supay', 'Cholita', 'Achachi', 'Infantil'] as const
export type CostumeCategory = (typeof CATEGORIES)[number]

export const COSTUME_STATUSES = ['Disponible', 'Reservado', 'Alquilado', 'Limpieza', 'Reparacion', 'Danado', 'Extraviado'] as const
export type CostumeStatus = (typeof COSTUME_STATUSES)[number]
export type PieceStatus = CostumeStatus

export const RESERVATION_STATUSES = ['Pendiente', 'Confirmada', 'Preparando', 'Entregada', 'EnAlquiler', 'Devuelta', 'Cancelada'] as const
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number]
/** Estados en los que una reserva de alquiler ocupa las fechas del traje. */
export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ['Pendiente', 'Confirmada', 'Preparando', 'Entregada', 'EnAlquiler']

export type OperationType = 'Alquiler' | 'Venta'
export type DepositStatus = 'Pendiente' | 'Registrado' | 'Devuelto' | 'Aplicado'
export type ClientStatus = 'Activo' | 'Nuevo' | 'Moroso'
export type RentalStatus = 'Preparando' | 'Entregado' | 'EnAlquiler' | 'Devuelto' | 'Vencido'
export type ReturnCondition = 'Completa' | 'ConRetraso' | 'ConDanos' | 'Incompleta'

export const PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'QR'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export type PaymentStatus = 'Pendiente' | 'Pagado' | 'Parcial' | 'Reembolsado'

export type UserRole = 'Administrador' | 'Empleado'
export type AccessEvent = 'Ingreso' | 'Salida' | 'Intento fallido' | 'Bloqueo'

export interface CostumeImage {
  url: string
  alt: string
}

export interface DashboardMetric {
  label: string
  value: number
  delta?: number
  suffix?: string
  prefix?: string
}
export interface MonthlyPoint {
  label: string
  value: number
}
export interface InventoryDistribution {
  status: CostumeStatus
  count: number
}
export interface AlertItem {
  id: string
  type: 'warning' | 'success' | 'info'
  title: string
  message: string
}
export interface DashboardStats {
  metrics: DashboardMetric[]
  distribution: InventoryDistribution[]
  alerts: AlertItem[]
  reservationsByMonth: MonthlyPoint[]
  revenueByMonth: MonthlyPoint[]
  topCostumes: MonthlyPoint[]
}
