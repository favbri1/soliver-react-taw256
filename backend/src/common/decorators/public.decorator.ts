import { SetMetadata } from '@nestjs/common'

export const IS_PUBLIC_KEY = 'isPublic'
/** Marca una ruta como pública (no exige token). Por defecto TODAS las rutas exigen JWT. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)
