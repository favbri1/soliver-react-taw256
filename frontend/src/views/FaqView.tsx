import { Link } from 'react-router-dom'
import { FAQS } from '@/config/business'

const faqs = FAQS

export default function FaqView() {
  return (
    <div className="container-page py-16">
      <p className="eyebrow">Ayuda</p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-ink-900 sm:text-4xl">Preguntas frecuentes</h1>
      <p className="mt-3 max-w-xl text-ink-500">
        Aquí respondemos las dudas más comunes sobre el alquiler y la venta de trajes de Caporal.
      </p>

      <div className="mt-8 space-y-4">
        {faqs.map((f) => (
          <div key={f.q} className="card p-5">
            <p className="font-display text-lg font-semibold text-ink-900">{f.q}</p>
            <p className="mt-1 text-sm text-ink-500">{f.a}</p>
          </div>
        ))}
      </div>

      <Link to="/" className="mt-8 inline-block text-sm font-medium text-wine-500 hover:underline">
        ← Volver al catálogo
      </Link>
    </div>
  )
}
