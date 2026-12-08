import type { DashboardMetric, DemoScenario, MonthlyPoint, InventoryDistribution, AlertItem } from '@/types'
import { reservationsByMonth, revenueByMonth, topCostumes } from '@/mocks/dashboard'
import { getScenario } from '@/mocks/demoScenarios'
import { delay } from '@/utils/async'
import { API_ENABLED, http } from '@/lib/api'

// Con la API, las cifras se calculan con los datos reales (GET /api/reports/dashboard) y el escenario se ignora.

export interface DashboardStats {
  metrics: DashboardMetric[]
  distribution: InventoryDistribution[]
  alerts: AlertItem[]
  reservationsByMonth: MonthlyPoint[]
  revenueByMonth: MonthlyPoint[]
  topCostumes: MonthlyPoint[]
}

export const dashboardService = {
  async getDashboardStats(scenario: DemoScenario = 'dia-normal'): Promise<DashboardStats> {
    if (API_ENABLED) return http<DashboardStats>('GET', '/reports/dashboard')
    const s = getScenario(scenario)
    return delay(
      {
        metrics: s.metrics,
        distribution: s.distribution,
        alerts: s.alerts,
        reservationsByMonth,
        revenueByMonth,
        topCostumes,
      },
      280,
    )
  },
}
