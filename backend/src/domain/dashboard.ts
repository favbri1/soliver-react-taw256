import { dayKey, MONTH_LABELS } from './dates'
import {
  COSTUME_STATUSES,
  type AlertItem,
  type DashboardMetric,
  type DashboardStats,
  type MonthlyPoint,
} from './types'

// Estadísticas del panel de control y de los reportes, calculadas con datos reales.
// Es una función pura: recibe listas simples y la fecha "ahora", y devuelve los números.

export interface DashboardInput {
  /** Trajes activos (sin eliminación lógica). */
  costumes: { id: string; name: string; status: string }[]
  /** Todos los trajes (incluidos los eliminados) para poder nombrar reservas antiguas. */
  allCostumes: { id: string; name: string }[]
  pieces: { status: string }[]
  reservations: { costumeId: string; status: string; createdAt: string }[]
  rentals: { status: string; returnDueAt: string }[]
  payments: { amount: number; status: string; date: string }[]
}

const PAID = ['Pagado', 'Parcial']
const ACTIVE_RENTAL = ['Entregado', 'EnAlquiler', 'Vencido']

/** Últimos 6 meses (incluido el actual): [{ key: '2026-09', label: 'Sep' }, ...] */
export function lastMonths(now: Date, count = 6): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    out.push({ key: d.toISOString().slice(0, 7), label: MONTH_LABELS[d.getUTCMonth()] })
  }
  return out
}

export function buildDashboard(input: DashboardInput, now: Date = new Date()): DashboardStats {
  const today = dayKey(now)
  const month = today.slice(0, 7)

  const count = (xs: unknown[], pred: (x: any) => boolean) => xs.filter(pred).length

  const metrics: DashboardMetric[] = [
    { label: 'Reservas de hoy', value: count(input.reservations, (r) => r.createdAt.slice(0, 10) === today) },
    { label: 'Alquileres activos', value: count(input.rentals, (r) => ACTIVE_RENTAL.includes(r.status)) },
    { label: 'Trajes disponibles', value: count(input.costumes, (c) => c.status === 'Disponible') },
    { label: 'Trajes reservados', value: count(input.costumes, (c) => c.status === 'Reservado') },
    {
      label: 'Devoluciones pendientes',
      value: count(input.rentals, (r) => r.status !== 'Devuelto' && r.returnDueAt.slice(0, 10) <= today),
    },
    {
      label: 'Ingresos del período',
      value: input.payments.filter((p) => PAID.includes(p.status) && p.date.slice(0, 7) === month).reduce((a, p) => a + p.amount, 0),
      prefix: 'Bs. ',
    },
  ]

  const distribution = COSTUME_STATUSES.map((status) => ({
    status,
    count: input.costumes.filter((c) => c.status === status).length,
  })).filter((d) => d.count > 0)

  // ---- alertas ----
  const alerts: AlertItem[] = []
  const overdue = count(input.rentals, (r) => r.status === 'Vencido')
  if (overdue > 0) {
    alerts.push({ id: 'alert-overdue', type: 'warning', title: 'Alquileres vencidos', message: `${overdue} alquiler(es) con la devolución vencida.` })
  }
  const outOfService = count(input.costumes, (c) => c.status === 'Danado' || c.status === 'Reparacion')
  if (outOfService > 0) {
    alerts.push({ id: 'alert-service', type: 'warning', title: 'Trajes fuera de servicio', message: `${outOfService} traje(s) dañados o en reparación.` })
  }
  const badPieces = count(input.pieces, (p) => p.status === 'Extraviado' || p.status === 'Danado')
  if (badPieces > 0) {
    alerts.push({ id: 'alert-pieces', type: 'warning', title: 'Piezas con incidencias', message: `${badPieces} pieza(s) extraviadas o dañadas en el inventario.` })
  }
  const pending = count(input.reservations, (r) => r.status === 'Pendiente')
  if (pending > 0) {
    alerts.push({ id: 'alert-pending', type: 'info', title: 'Reservas pendientes', message: `${pending} reserva(s) esperan confirmación.` })
  }
  if (alerts.length === 0) {
    alerts.push({ id: 'alert-ok', type: 'success', title: 'Todo en orden', message: 'No hay alertas críticas en este momento.' })
  }

  // ---- series mensuales ----
  const months = lastMonths(now)
  const reservationsByMonth: MonthlyPoint[] = months.map((m) => ({
    label: m.label,
    value: count(input.reservations, (r) => r.createdAt.slice(0, 7) === m.key),
  }))
  const revenueByMonth: MonthlyPoint[] = months.map((m) => ({
    label: m.label,
    value: input.payments.filter((p) => PAID.includes(p.status) && p.date.slice(0, 7) === m.key).reduce((a, p) => a + p.amount, 0),
  }))

  // ---- trajes más reservados ----
  const names = new Map(input.allCostumes.map((c) => [c.id, c.name]))
  const tally = new Map<string, number>()
  for (const r of input.reservations) {
    if (r.status === 'Cancelada') continue
    tally.set(r.costumeId, (tally.get(r.costumeId) ?? 0) + 1)
  }
  const topCostumes: MonthlyPoint[] = [...tally.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, value]) => ({ label: names.get(id) ?? id, value }))

  return { metrics, distribution, alerts, reservationsByMonth, revenueByMonth, topCostumes }
}
