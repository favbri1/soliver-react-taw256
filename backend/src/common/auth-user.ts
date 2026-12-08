import type { UserRole } from '../domain/types'

/** Usuario autenticado que el guard adjunta a la petición. */
export interface AuthUser {
  id: string
  username: string
  fullName: string
  role: UserRole
}
