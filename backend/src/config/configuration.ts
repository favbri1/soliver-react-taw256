const int = (v: string | undefined, d: number): number => {
  const n = parseInt(v ?? '', 10)
  return Number.isFinite(n) ? n : d
}
const bool = (v: string | undefined, d: boolean): boolean =>
  v === undefined || v === '' ? d : ['true', '1', 'yes'].includes(v.toLowerCase())

export interface DbSettings {
  host: string
  port: number
  user: string
  password: string
  name: string
  ssl: boolean
}

/** Convierte una DATABASE_URL (postgres://usuario:clave@host:5432/base?sslmode=require) en sus partes. */
export function parseDatabaseUrl(url: string | undefined): DbSettings | null {
  if (!url) return null
  try {
    const u = new URL(url)
    if (!/^postgres(ql)?:$/.test(u.protocol)) return null
    return {
      host: u.hostname,
      port: u.port ? parseInt(u.port, 10) : 5432,
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      name: u.pathname.replace(/^\//, ''),
      ssl: ['require', 'verify-ca', 'verify-full', 'prefer'].includes(u.searchParams.get('sslmode') ?? '') || u.searchParams.get('ssl') === 'true',
    }
  } catch {
    return null
  }
}

/** Toda la configuración sale de variables de entorno (ver .env.example). */
export default () => {
  // Muchos servicios de hosting entregan la base de datos como una sola DATABASE_URL: tiene prioridad.
  const fromUrl = parseDatabaseUrl(process.env.DATABASE_URL)
  return {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: int(process.env.PORT, 3000),
  /** Cantidad de proxys de confianza delante de la API (nginx / ingress). Con 1 no se puede falsificar la IP del log. */
  trustProxyHops: int(process.env.TRUST_PROXY_HOPS, 1),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  db: {
    host: fromUrl?.host ?? process.env.DB_HOST ?? 'localhost',
    port: fromUrl?.port ?? int(process.env.DB_PORT, 5432),
    user: fromUrl?.user ?? process.env.DB_USER ?? 'soliver',
    password: fromUrl?.password ?? process.env.DB_PASSWORD ?? 'soliver',
    name: fromUrl?.name ?? process.env.DB_NAME ?? 'soliver',
    sync: bool(process.env.DB_SYNC, true),
    ssl: fromUrl?.ssl ?? bool(process.env.DB_SSL, false),
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'cambia-este-secreto-por-uno-largo-y-aleatorio',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  },
  auth: {
    maxAttempts: int(process.env.LOGIN_MAX_ATTEMPTS, 3),
    lockSeconds: int(process.env.LOGIN_LOCK_SECONDS, 60),
    resetCodeMinutes: int(process.env.RESET_CODE_MINUTES, 10),
    exposeResetCode: bool(process.env.EXPOSE_RESET_CODE, false),
    captchaEnabled: bool(process.env.CAPTCHA_ENABLED, true),
  },
  seed: {
    demoData: bool(process.env.SEED_DEMO_DATA, true),
    adminPassword: process.env.ADMIN_PASSWORD ?? 'Morenada#2026',
    employeePassword: process.env.EMPLOYEE_PASSWORD ?? 'Tinku@2026!',
  },
  mail: {
    host: process.env.SMTP_HOST ?? '',
    port: int(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? 'SOLIVER <no-reply@soliver.bo>',
  },
  }
}

export type AppConfig = ReturnType<typeof import('./configuration').default>

/** En producción no se acepta arrancar con el secreto JWT de ejemplo o uno corto. */
export function assertSafeConfig(cfg: AppConfig): string[] {
  const warnings: string[] = []
  if (cfg.nodeEnv === 'production') {
    if (cfg.jwt.secret.length < 32 || cfg.jwt.secret.startsWith('cambia-este-secreto')) {
      throw new Error('JWT_SECRET inseguro: define un valor aleatorio de al menos 32 caracteres.')
    }
    if (cfg.auth.exposeResetCode) warnings.push('EXPOSE_RESET_CODE=true: el código de recuperación se devuelve en la respuesta (solo para demostración).')
    if (cfg.db.sync) warnings.push('DB_SYNC=true: el esquema se modifica automáticamente. En producción real usa migraciones.')
  }
  return warnings
}
