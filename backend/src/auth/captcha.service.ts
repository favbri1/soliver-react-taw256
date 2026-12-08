import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { captchaSvg, normalizeCaptchaAnswer, randomCaptchaCode } from '../domain/captcha'
import { randomHex, safeEqualHex, sha256Hex } from '../domain/hash'

interface CaptchaPayload {
  type: string
  n: string
  h: string
}

/**
 * CAPTCHA generado y validado EN EL SERVIDOR.
 * No guarda el código: el token firmado (JWT, 5 min) lleva solo un hash del código con una sal,
 * así funciona con varias réplicas. Cada token solo se acepta una vez por réplica (anti-repetición).
 */
@Injectable()
export class CaptchaService {
  private readonly used = new Map<string, number>()

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private get secret(): string {
    return this.config.get<string>('jwt.secret') ?? ''
  }

  async create(): Promise<{ token: string; svg: string }> {
    const code = randomCaptchaCode()
    const nonce = randomHex(8)
    const hash = sha256Hex(`${this.secret}:${nonce}:${code}`)
    const token = await this.jwt.signAsync({ type: 'captcha', n: nonce, h: hash }, { expiresIn: '5m' })
    return { token, svg: captchaSvg(code) }
  }

  async verify(token: string | undefined, answer: string | undefined): Promise<boolean> {
    if (!token || !answer) return false
    this.purge()
    try {
      const p = await this.jwt.verifyAsync<CaptchaPayload>(token)
      if (p.type !== 'captcha' || this.used.has(p.n)) return false
      // El token se "gasta" aunque la respuesta sea incorrecta: hay que pedir otro CAPTCHA.
      this.used.set(p.n, Date.now() + 5 * 60_000)
      return safeEqualHex(sha256Hex(`${this.secret}:${p.n}:${normalizeCaptchaAnswer(answer)}`), p.h)
    } catch {
      return false
    }
  }

  private purge(): void {
    const now = Date.now()
    for (const [k, exp] of this.used) if (exp < now) this.used.delete(k)
  }
}
