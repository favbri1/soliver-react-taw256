// Bloqueo por intentos fallidos de inicio de sesión (puro y probado).
export interface AttemptState {
  attempts: number
  lockedUntil: number | null // epoch en milisegundos
}

export interface LockInfo {
  locked: boolean
  remainingSeconds: number
  attemptsLeft: number
}

/** Estado actual de bloqueo. Un bloqueo vencido equivale a empezar de cero. */
export function lockInfo(state: AttemptState | null, now: number, maxAttempts: number): LockInfo {
  if (!state) return { locked: false, remainingSeconds: 0, attemptsLeft: maxAttempts }
  if (state.lockedUntil) {
    const remainingMs = state.lockedUntil - now
    if (remainingMs > 0) return { locked: true, remainingSeconds: Math.ceil(remainingMs / 1000), attemptsLeft: 0 }
    return { locked: false, remainingSeconds: 0, attemptsLeft: maxAttempts }
  }
  return { locked: false, remainingSeconds: 0, attemptsLeft: Math.max(0, maxAttempts - state.attempts) }
}

/** Registra un intento fallido y devuelve el nuevo estado. */
export function registerFailure(
  state: AttemptState | null,
  now: number,
  maxAttempts: number,
  lockSeconds: number,
): { state: AttemptState; info: LockInfo; justLocked: boolean } {
  // Si el bloqueo ya venció, el contador se reinicia.
  const base: AttemptState = !state || (state.lockedUntil !== null && state.lockedUntil <= now) ? { attempts: 0, lockedUntil: null } : state
  const next: AttemptState = { attempts: base.attempts + 1, lockedUntil: null }
  const justLocked = next.attempts >= maxAttempts
  if (justLocked) next.lockedUntil = now + lockSeconds * 1000
  return { state: next, info: lockInfo(next, now, maxAttempts), justLocked }
}
