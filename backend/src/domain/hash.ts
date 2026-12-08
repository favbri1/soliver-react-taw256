import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto'

export const sha256Hex = (s: string): string => createHash('sha256').update(s).digest('hex')
export const randomHex = (bytes = 16): string => randomBytes(bytes).toString('hex')

/** Comparación de hashes hexadecimales en tiempo constante. */
export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/** Código numérico de 6 dígitos para recuperar la contraseña (criptográficamente aleatorio). */
export const randomResetCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, '0')
