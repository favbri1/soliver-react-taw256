import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { IS_PUBLIC_KEY } from '../decorators/public.decorator'
import type { AuthUser } from '../auth-user'
import type { UserRole } from '../../domain/types'

interface AccessPayload {
  type?: string
  sub: string
  username: string
  fullName: string
  role: UserRole
}

/**
 * Guard global: toda ruta exige "Authorization: Bearer <token>" salvo las marcadas con @Public().
 * Los tokens de CAPTCHA (type = 'captcha') se rechazan aquí.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])
    if (isPublic) return true

    const req = context.switchToHttp().getRequest()
    const header: string | undefined = req.headers?.authorization
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined
    if (!token) throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Inicia sesión para continuar.' })

    try {
      const payload = await this.jwt.verifyAsync<AccessPayload>(token)
      if (payload.type !== 'access') throw new Error('tipo de token inválido')
      const user: AuthUser = { id: payload.sub, username: payload.username, fullName: payload.fullName, role: payload.role }
      req.user = user
      return true
    } catch {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'La sesión expiró o no es válida. Inicia sesión de nuevo.' })
    }
  }
}
