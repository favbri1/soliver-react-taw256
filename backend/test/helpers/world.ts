import { JwtService } from '@nestjs/jwt'
import type { ConfigService } from '@nestjs/config'
import { AuditService } from '../../src/audit/audit.service'
import { AuthService } from '../../src/auth/auth.service'
import { CaptchaService } from '../../src/auth/captcha.service'
import { ClientsService } from '../../src/clients/clients.service'
import { CostumesService } from '../../src/costumes/costumes.service'
import { AccessLog, Client, Costume, LoginAttempt, PasswordReset, Payment, Piece, Rental, Reservation, ReturnRecord, User } from '../../src/entities'
import type { MailService } from '../../src/mail/mail.service'
import { PaymentsService } from '../../src/payments/payments.service'
import { RentalsService } from '../../src/rentals/rentals.service'
import { ReportsService } from '../../src/reports/reports.service'
import { ReservationsService } from '../../src/reservations/reservations.service'
import { ReturnsService } from '../../src/returns/returns.service'
import { SeedService } from '../../src/seed/seed.service'
import { UsersService } from '../../src/users/users.service'
import { asRepo, FakeRepo } from './fake-repo'

export const TEST_SECRET = 'secreto-de-pruebas-0123456789abcdef'

export function fakeConfig(overrides: Record<string, unknown> = {}): ConfigService {
  const values: Record<string, unknown> = {
    'jwt.secret': TEST_SECRET,
    'jwt.expiresIn': '8h',
    'auth.maxAttempts': 3,
    'auth.lockSeconds': 60,
    'auth.resetCodeMinutes': 10,
    'auth.exposeResetCode': true,
    'auth.captchaEnabled': true,
    'seed.demoData': true,
    'seed.adminPassword': 'Morenada#2026',
    'seed.employeePassword': 'Tinku@2026!',
    ...overrides,
  }
  return { get: (k: string) => values[k] } as unknown as ConfigService
}

/** Todo el backend armado con repositorios en memoria: se ejecuta el código REAL de los servicios. */
export function makeWorld(configOverrides: Record<string, unknown> = {}) {
  const r = {
    users: new FakeRepo<User>(),
    attempts: new FakeRepo<LoginAttempt>('key'),
    resets: new FakeRepo<PasswordReset>(),
    logs: new FakeRepo<AccessLog>(),
    costumes: new FakeRepo<Costume>('id', 'deletedAt'),
    pieces: new FakeRepo<Piece>(),
    clients: new FakeRepo<Client>(),
    reservations: new FakeRepo<Reservation>(),
    rentals: new FakeRepo<Rental>(),
    returns: new FakeRepo<ReturnRecord>(),
    payments: new FakeRepo<Payment>(),
  }
  const config = fakeConfig(configOverrides)
  const jwt = new JwtService({ secret: TEST_SECRET })
  const mailed: { to: string; code: string }[] = []
  const mail = {
    sendResetCode: async (to: string, _name: string, code: string) => {
      mailed.push({ to, code })
    },
  } as unknown as MailService

  const users = new UsersService(asRepo(r.users))
  const audit = new AuditService(asRepo(r.logs))
  const captcha = new CaptchaService(jwt, config)
  const auth = new AuthService(users, asRepo(r.attempts), asRepo(r.resets), jwt, config, captcha, audit, mail)
  const clients = new ClientsService(asRepo(r.clients), asRepo(r.reservations))
  const costumes = new CostumesService(asRepo(r.costumes), asRepo(r.pieces))
  const reservations = new ReservationsService(asRepo(r.reservations), asRepo(r.costumes), clients)
  const rentals = new RentalsService(asRepo(r.rentals))
  const returns = new ReturnsService(asRepo(r.returns), asRepo(r.rentals), asRepo(r.reservations), asRepo(r.pieces))
  const payments = new PaymentsService(asRepo(r.payments), asRepo(r.reservations))
  const reports = new ReportsService(asRepo(r.costumes), asRepo(r.pieces), asRepo(r.reservations), asRepo(r.rentals), asRepo(r.payments))
  const seed = new SeedService(config, users, asRepo(r.costumes), asRepo(r.pieces), asRepo(r.clients), asRepo(r.reservations), asRepo(r.rentals), asRepo(r.returns), asRepo(r.payments))

  return { r, config, jwt, mailed, users, audit, captcha, auth, clients, costumes, reservations, rentals, returns, payments, reports, seed }
}

export type World = ReturnType<typeof makeWorld>

export const CTX = { ip: '203.0.113.7', browser: 'Chrome 120 · Windows' }

/** Lee el texto de un CAPTCHA a partir del SVG (los caracteres están en orden en los <text>). */
export function captchaTextFromSvg(svg: string): string {
  return [...svg.matchAll(/>([A-Z2-9])<\/text>/g)].map((m) => m[1]).join('')
}

/** Pide un CAPTCHA y lo resuelve bien. */
export async function solveCaptcha(w: World): Promise<{ captchaToken: string; captchaAnswer: string }> {
  const c = await w.captcha.create()
  return { captchaToken: c.token, captchaAnswer: captchaTextFromSvg(c.svg) }
}

/** Siembra usuarios y datos de ejemplo. */
export async function seeded(configOverrides: Record<string, unknown> = {}, now = new Date()) {
  const w = makeWorld(configOverrides)
  await w.seed.seedUsers()
  await w.seed.seedDemoData(now)
  return w
}

export async function status(p: Promise<unknown>): Promise<{ status: number; body: any }> {
  try {
    await p
  } catch (e: any) {
    return { status: e.getStatus?.() ?? 0, body: e.getResponse?.() ?? {} }
  }
  throw new Error('Se esperaba que la operación fallara, pero tuvo éxito.')
}
