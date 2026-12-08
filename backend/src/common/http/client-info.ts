import { detectBrowser } from '../../domain/browser'

export interface ClientContext {
  ip: string
  browser: string
}

interface RequestLike {
  ip?: string
  headers: Record<string, string | string[] | undefined>
}

/**
 * IP y navegador de quien hace la petición. Con `trust proxy` activado (nginx/ingress),
 * Express ya resuelve la IP real desde X-Forwarded-For.
 */
export function getClientInfo(req: RequestLike): ClientContext {
  const ua = req.headers['user-agent']
  const ip = (req.ip ?? '').replace(/^::ffff:/, '') || 'desconocida'
  return { ip, browser: detectBrowser(Array.isArray(ua) ? ua[0] : ua ?? '') }
}
