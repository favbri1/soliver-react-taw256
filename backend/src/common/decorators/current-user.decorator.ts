import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import type { AuthUser } from '../auth-user'

/** Inyecta el usuario autenticado (el que puso JwtAuthGuard). */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user)
