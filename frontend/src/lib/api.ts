// Cliente HTTP de la API (NestJS).
//
// MODO DUAL: si existe la variable VITE_API_URL (ej. "/api" o "http://localhost:3000/api") la aplicación
// habla con el backend real. Si no existe, todo funciona con los datos de ejemplo (src/mocks), como antes.

export const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')
export const API_ENABLED = API_URL.length > 0

/** Evento que se dispara cuando el servidor rechaza el token (sesión vencida). */
export const SESSION_EXPIRED_EVENT = 'soliver:session-expired'

const TOKEN_KEY = 'soliver_token'
let memoryToken: string | null = null

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? memoryToken
  } catch {
    return memoryToken
  }
}

export function setToken(token: string | null): void {
  memoryToken = token
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* sessionStorage bloqueado: se usa solo la memoria */
  }
}

/** Error devuelto por la API. `code` y `field` los envía el backend (ej. LOCKED, CAPTCHA_INVALID, field: 'password'). */
export class ApiError extends Error {
  status: number
  code?: string
  field?: string
  data: Record<string, any>

  constructor(status: number, message: string, data: Record<string, any> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = data.code
    this.field = data.field
    this.data = data
  }
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}

async function toError(res: Response): Promise<ApiError> {
  let data: Record<string, any> = {}
  try {
    data = await res.json()
  } catch {
    /* respuesta sin JSON */
  }
  const message = Array.isArray(data.message) ? data.message.join(' ') : data.message || `Error ${res.status}`
  if (res.status === 401 && data.code === 'INVALID_TOKEN' && getToken()) {
    // La sesión venció o el token no es válido: se limpia y se avisa a la aplicación.
    setToken(null)
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
  return new ApiError(res.status, message, data)
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(API_URL + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Inténtalo nuevamente.')
  }
  if (!res.ok) throw await toError(res)
  return res
}

export async function http<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const res = await request(method, path, body)
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** Para descargas (ej. el reporte PDF). */
export async function httpBlob(path: string): Promise<Blob> {
  return (await request('GET', path)).blob()
}
