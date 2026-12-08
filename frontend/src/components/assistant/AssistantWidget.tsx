import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, RotateCcw, Send, X } from 'lucide-react'
import { createAssistant, initialState, type AssistantReply, type ConversationState } from '@/assistant/engine'
import { serviceTools } from '@/assistant/tools'
import { CONTACT } from '@/config/business'
import { resolveImage } from '@/lib/images'
import logo from '@/assets/logo.png'

interface Message extends Partial<AssistantReply> {
  id: number
  role: 'user' | 'bot'
  text: string
}

/** Asistente virtual "Soli": ayuda a elegir trajes, ver precios, disponibilidad, totales y el estado de una reserva. */
export default function AssistantWidget() {
  const bot = useMemo(() => createAssistant(serviceTools), [])
  const stateRef = useRef<ConversationState>(initialState())
  const seq = useRef(1)
  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  const push = (m: Omit<Message, 'id'>) => setMessages((list) => [...list, { ...m, id: seq.current++ }])

  // Al abrir por primera vez, Soli saluda.
  useEffect(() => {
    if (open && messages.length === 0) {
      const g = bot.greeting()
      push({ role: 'bot', ...g })
    }
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Siempre se ve el último mensaje.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, busy])

  async function send(raw: string) {
    const text = raw.trim()
    if (!text || busy) return
    push({ role: 'user', text })
    setInput('')
    setBusy(true)
    try {
      const [r] = await Promise.all([bot.reply(stateRef.current, text), new Promise((res) => setTimeout(res, 350))])
      stateRef.current = r.state
      push({ role: 'bot', ...r.reply })
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    stateRef.current = initialState()
    setMessages([])
    push({ role: 'bot', ...bot.greeting() })
  }

  const lastBotId = [...messages].reverse().find((m) => m.role === 'bot')?.id

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir el asistente virtual"
          aria-expanded={false}
          className="focus-ring fixed bottom-5 right-4 z-40 flex items-center gap-2 rounded-full bg-gold-500 px-4 py-3 text-sm font-semibold text-ink-900 shadow-lg transition-transform hover:scale-105 sm:right-6"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Asistente</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Asistente virtual SOLIVER"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          className="fixed inset-x-3 bottom-4 z-40 flex max-h-[min(640px,calc(100vh-2rem))] flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:w-[390px]"
        >
          <header className="flex items-center gap-3 bg-ink-900 px-4 py-3 text-white">
            <img src={logo} alt="" className="h-9 w-9 rounded-full bg-white object-cover" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="font-display text-base font-semibold">Soli</p>
              <p className="truncate text-[11px] text-white/60">Asistente virtual de SOLIVER</p>
            </div>
            <button type="button" onClick={reset} aria-label="Reiniciar la conversación" title="Reiniciar" className="focus-ring rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white">
              <RotateCcw className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar el asistente" className="focus-ring rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </header>

          <div role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-ink-50 p-3">
            {messages.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`max-w-[88%] ${m.role === 'user' ? '' : 'w-full'}`}>
                  <div
                    className={`whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm ${
                      m.role === 'user' ? 'rounded-br-sm bg-ink-900 text-white' : 'rounded-bl-sm border border-ink-100 bg-white text-ink-900'
                    }`}
                  >
                    {m.text}
                  </div>

                  {m.cards && m.cards.length > 0 && (
                    <ul className="mt-2 space-y-2">
                      {m.cards.map((c) => (
                        <li key={c.id}>
                          <Link
                            to={c.to}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-3 rounded-xl border border-ink-100 bg-white p-2 transition-colors hover:border-ink-900/40"
                          >
                            <img src={resolveImage(c.image)} alt={c.name} className="h-16 w-14 shrink-0 rounded-lg object-cover" />
                            <span className="min-w-0 flex-1 text-xs leading-snug">
                              <span className="block truncate text-sm font-semibold text-ink-900">{c.name}</span>
                              <span className="block text-ink-400">{c.categoryLabel} · {c.sizes}</span>
                              <span className="block font-medium text-gold-600">{c.rentalLine}</span>
                              {c.saleLine ? <span className="block font-medium text-ink-900">{c.saleLine}</span> : null}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  {m.links && m.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.links.map((l) =>
                        l.to ? (
                          <Link key={l.label} to={l.to} onClick={() => setOpen(false)} className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-900 hover:border-ink-900/40">
                            {l.label}
                          </Link>
                        ) : (
                          <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-900 hover:border-ink-900/40">
                            {l.label} ↗
                          </a>
                        ),
                      )}
                    </div>
                  )}

                  {m.id === lastBotId && m.chips && m.chips.length > 0 && !busy && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.chips.map((chip) => (
                        <button key={chip} type="button" onClick={() => send(chip)} className="focus-ring rounded-full bg-gold-500/15 px-3 py-1.5 text-xs font-medium text-ink-900 hover:bg-gold-500/30">
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start" aria-label="Soli está escribiendo">
                <div className="flex gap-1 rounded-2xl rounded-bl-sm border border-ink-100 bg-white px-4 py-3">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-400" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-400 [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-400 [animation-delay:300ms]" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
            className="border-t border-ink-100 bg-white p-3"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={300}
                type="text"
                autoComplete="off"
                placeholder="Escribe tu pregunta…"
                aria-label="Escribe tu pregunta"
                className="focus-ring min-w-0 flex-1 rounded-full border border-ink-200 px-4 py-2.5 text-sm"
              />
              <button type="submit" disabled={busy || !input.trim()} aria-label="Enviar" className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white disabled:opacity-40">
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-ink-400">
              Asistente automático, no es una persona. ¿Necesitas ayuda humana?{' '}
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="font-medium text-wine-500 hover:underline">
                Escríbenos por WhatsApp
              </a>
            </p>
          </form>
        </section>
      )}
    </>
  )
}
