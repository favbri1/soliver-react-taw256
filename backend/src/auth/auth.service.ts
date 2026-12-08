import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { InjectRepository } from '@nestjs/typeorm'
import * as bcrypt from 'bcryptjs'
import { Repository } from 'typeorm'
import { AuditService } from '../audit/audit.service'
import type { ClientContext } from '../common/http/client-info'
import { randomHex, randomResetCode, safeEqualHex, sha256Hex } from '../domain/hash'
import { lockInfo, registerFailure, type AttemptState } from '../domain/lockout'
import { validateNewPassword } from '../domain/password'
import { validateFullName, validateOptionalEmail, validateUsername } from '../domain/validators'
import { LoginAttempt, PasswordReset, type User } from '../entities'
import { MailService } from '../mail/mail.service'
import { toPublicUser, UsersService, type PublicUser } from '../users/users.service'
import type { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto'
import { CaptchaService } from './captcha.service'

const BCRYPT_ROUNDS = 10
const MAX_CODE_TRIES = 5

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)
  private dummyHash: string | null = null

  constructor(
    private readonly users: UsersService,
    @InjectRepository(LoginAttempt) private readonly attempts: Repository<LoginAttempt>,
    @InjectRepository(PasswordReset) private readonly resets: Repository<PasswordReset>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly captcha: CaptchaService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  // ---- configuración (con valores por defecto seguros) ----
  private get maxAttempts(): number {
    return this.config.get<number>('auth.maxAttempts') ?? 3
  }
  private get lockSeconds(): number {
    return this.config.get<number>('auth.lockSeconds') ?? 60
  }
  private get resetMinutes(): number {
    return this.config.get<number>('auth.resetCodeMinutes') ?? 10
  }

  // ---------------------------------------------------------------- login
  async login(dto: LoginDto, ctx: ClientContext): Promise<{ accessToken: string; user: PublicUser }> {
    const key = await this.lockKey(dto.username)
    const row = await this.attempts.findOne({ where: { key } })
    const prev: AttemptState | null = row ? { attempts: row.attempts, lockedUntil: row.lockedUntil } : null

    // 1) ¿Está bloqueado? Se responde antes de mirar CAPTCHA o contraseña.
    const info = lockInfo(prev, Date.now(), this.maxAttempts)
    if (info.locked) throw this.lockedError(info.remainingSeconds)

    // 2) CAPTCHA (validado en el servidor). Fallar el CAPTCHA no cuenta como intento de contraseña.
    if (this.config.get<boolean>('auth.captchaEnabled') ?? true) {
      const ok = await this.captcha.verify(dto.captchaToken, dto.captchaAnswer)
      if (!ok) throw new BadRequestException({ code: 'CAPTCHA_INVALID', message: 'El código de verificación no coincide. Prueba con el nuevo.' })
    }

    // 3) Credenciales. Se compara siempre con un hash para que el tiempo no revele si el usuario existe.
    const user = await this.users.findByIdentifier(dto.username)
    let valid = false
    if (user) valid = await bcrypt.compare(dto.password, user.passwordHash)
    else await bcrypt.compare(dto.password, this.getDummyHash())

    if (user && valid) {
      if (row) await this.attempts.delete({ key })
      await this.audit.log(user.username, 'Ingreso', ctx)
      return { accessToken: await this.signAccessToken(user), user: toPublicUser(user) }
    }

    // 4) Falló: se cuenta el intento y, al llegar al máximo, se bloquea.
    const failure = registerFailure(prev, Date.now(), this.maxAttempts, this.lockSeconds)
    await this.attempts.save(this.attempts.create({ key, attempts: failure.state.attempts, lockedUntil: failure.state.lockedUntil }))
    const who = user?.username ?? dto.username.trim().slice(0, 50)
    await this.audit.log(who, 'Intento fallido', ctx)
    if (failure.justLocked) {
      await this.audit.log(who, 'Bloqueo', ctx)
      throw this.lockedError(failure.info.remainingSeconds)
    }
    throw new UnauthorizedException({
      code: 'INVALID_CREDENTIALS',
      message: 'Usuario o contraseña incorrectos.',
      attemptsLeft: failure.info.attemptsLeft,
    })
  }

  async logout(user: { username: string }, ctx: ClientContext): Promise<{ ok: true }> {
    await this.audit.log(user.username, 'Salida', ctx)
    return { ok: true }
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId)
    if (!user) throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'La sesión no es válida.' })
    return toPublicUser(user)
  }

  // ---------------------------------------------------------------- registro
  async register(dto: RegisterDto): Promise<PublicUser> {
    const username = dto.username.trim().toLowerCase()
    const email = dto.email.trim().toLowerCase()

    const fieldError =
      this.fieldErr('fullName', validateFullName(dto.fullName)) ??
      this.fieldErr('username', validateUsername(username)) ??
      this.fieldErr('email', email ? validateOptionalEmail(email) : 'Ingresa tu correo electrónico.')
    if (fieldError) throw new BadRequestException(fieldError)

    // La política de contraseña (débil / intermedia / fuerte) se exige AQUÍ, no solo en el formulario.
    const pwdError = validateNewPassword(dto.password, username)
    if (pwdError) throw new BadRequestException({ field: 'password', message: pwdError })

    if (await this.users.findByUsername(username)) throw new ConflictException({ field: 'username', message: 'Ese nombre de usuario ya está en uso.' })
    if (await this.users.findByEmail(email)) throw new ConflictException({ field: 'email', message: 'Ese correo ya está registrado.' })

    const user = await this.users.create({
      fullName: dto.fullName.trim().replace(/\s+/g, ' '),
      username,
      email,
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      // Mínimo privilegio: toda cuenta nueva es "Empleado".
      role: 'Empleado',
    })
    return toPublicUser(user)
  }

  // ---------------------------------------------------------------- recuperar contraseña
  async forgotPassword(dto: ForgotPasswordDto): Promise<{ expiresInMinutes: number; demoCode?: string }> {
    const minutes = this.resetMinutes
    const user = await this.users.findByIdentifier(dto.identifier)
    // La respuesta es la misma exista o no la cuenta (no se revela qué cuentas existen).
    if (!user) return { expiresInMinutes: minutes }

    const code = randomResetCode()
    const salt = randomHex(8)
    // Solo vale el código más reciente.
    await this.resets.delete({ userId: user.id })
    await this.resets.save(
      this.resets.create({
        id: `RST-${Date.now()}-${randomHex(3)}`,
        userId: user.id,
        codeHash: sha256Hex(salt + code),
        salt,
        expiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
        tries: 0,
        usedAt: null,
        createdAt: new Date().toISOString(),
      }),
    )
    try {
      await this.mail.sendResetCode(user.email, user.fullName, code, minutes)
    } catch (e) {
      this.logger.error(`No se pudo enviar el correo de recuperación: ${(e as Error).message}`)
    }
    // Sin servidor de correo, para la demostración la API puede devolver el código (EXPOSE_RESET_CODE).
    const expose = this.config.get<boolean>('auth.exposeResetCode') ?? false
    return expose ? { expiresInMinutes: minutes, demoCode: code } : { expiresInMinutes: minutes }
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ ok: true }> {
    const invalid = () => new BadRequestException({ code: 'INVALID_CODE', field: 'code', message: 'Código inválido o vencido. Solicita uno nuevo.' })

    const user = await this.users.findByIdentifier(dto.identifier)
    if (!user) throw invalid()
    const rows = await this.resets.find({ where: { userId: user.id } })
    const reset = rows.filter((r) => !r.usedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    if (!reset || Date.parse(reset.expiresAt) < Date.now() || reset.tries >= MAX_CODE_TRIES) throw invalid()

    if (!safeEqualHex(sha256Hex(reset.salt + dto.code.trim()), reset.codeHash)) {
      reset.tries += 1
      await this.resets.save(reset)
      throw invalid()
    }

    const pwdError = validateNewPassword(dto.newPassword, user.username)
    if (pwdError) throw new BadRequestException({ field: 'password', message: pwdError })
    if (await bcrypt.compare(dto.newPassword, user.passwordHash)) {
      throw new BadRequestException({ field: 'password', message: 'La nueva contraseña debe ser distinta a la actual.' })
    }

    await this.users.setPasswordHash(user.id, await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS))
    // El código es de un solo uso y se desbloquea la cuenta.
    reset.usedAt = new Date().toISOString()
    await this.resets.save(reset)
    await this.attempts.delete({ key: user.username })
    return { ok: true }
  }

  // ---------------------------------------------------------------- helpers
  /** Clave de bloqueo: el usuario real si existe (así "admin" y "admin@correo" cuentan juntos). */
  private async lockKey(identifier: string): Promise<string> {
    const user = await this.users.findByIdentifier(identifier)
    return user ? user.username : identifier.trim().toLowerCase().slice(0, 100)
  }

  private lockedError(remainingSeconds: number): HttpException {
    return new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        code: 'LOCKED',
        message: 'Acceso bloqueado temporalmente por demasiados intentos fallidos.',
        remainingSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    )
  }

  private fieldErr(field: string, message: string): { field: string; message: string } | null {
    return message ? { field, message } : null
  }

  private async signAccessToken(user: User): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, username: user.username, fullName: user.fullName, role: user.role, type: 'access' })
  }

  private getDummyHash(): string {
    if (!this.dummyHash) this.dummyHash = bcrypt.hashSync(randomHex(8), BCRYPT_ROUNDS)
    return this.dummyHash
  }
}
