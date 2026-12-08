import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { getClientInfo } from '../http/client-info'

/** Inyecta { ip, browser } del cliente en el método del controlador. */
export const ClientInfo = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>
  getClientInfo(ctx.switchToHttp().getRequest()),
)
