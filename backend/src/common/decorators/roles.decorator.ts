import { SetMetadata } from '@nestjs/common'
import type { UserRole } from '../../domain/types'

export const ROLES_KEY = 'roles'
/** Restringe una ruta a ciertos roles (ej. @Roles('Administrador')). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles)
