import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { API_ENABLED, SESSION_EXPIRED_EVENT } from '@/lib/api'
import { useUiStore } from '@/stores/ui.store'
import { canAccess } from '@/utils/permissions'
import ForbiddenView from '@/views/ForbiddenView'
import AdminSidebar from '@/components/layout/AdminSidebar'
import AdminDrawer from '@/components/layout/AdminDrawer'
import AdminHeader from '@/components/layout/AdminHeader'
import DemoScenarioBar from '@/components/layout/DemoScenarioBar'

export default function AdminLayout() {
  const role = useUiStore((s) => s.role)
  const logout = useUiStore((s) => s.logout)
  const pushToast = useUiStore((s) => s.pushToast)
  const navigate = useNavigate()

  // Si el servidor indica que el token venció, se cierra la sesión y se vuelve al login.
  useEffect(() => {
    const onExpired = () => {
      logout()
      pushToast('Tu sesión expiró. Inicia sesión de nuevo.', 'info')
      navigate('/login', { replace: true })
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [logout, navigate, pushToast])
  const { pathname } = useLocation()
  // Permisos por rol: si el rol no puede ver la ruta, se muestra "Acceso denegado".
  const allowed = canAccess(role, pathname)

  return (
    <div className="flex min-h-screen bg-ink-50/60">
      <AdminSidebar />
      <AdminDrawer />
      <div className="flex min-h-screen flex-1 flex-col">
        <AdminHeader />
        {/* Con datos reales no hay escenarios de demostración: el panel muestra la información verdadera. */}
        {!API_ENABLED && <DemoScenarioBar />}
        <main className="fade-in flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {allowed ? <Outlet /> : <ForbiddenView />}
        </main>
      </div>
    </div>
  )
}
