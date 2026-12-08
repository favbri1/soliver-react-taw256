import { Outlet } from 'react-router-dom'
import PublicHeader from '@/components/layout/PublicHeader'
import PublicFooter from '@/components/layout/PublicFooter'
import AssistantWidget from '@/components/assistant/AssistantWidget'

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-ink-50">
      <PublicHeader />
      <main className="fade-in flex-1">
        <Outlet />
      </main>
      <PublicFooter />
      {/* Asistente virtual (solo en el sitio público) */}
      <AssistantWidget />
    </div>
  )
}
