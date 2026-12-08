import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '../common/auth-user'
import { ClientInfo } from '../common/decorators/client-info.decorator'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { Public } from '../common/decorators/public.decorator'
import type { ClientContext } from '../common/http/client-info'
import { AuthService } from './auth.service'
import { CaptchaService } from './captcha.service'
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto'

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly captcha: CaptchaService,
  ) {}

  @Public()
  @Get('captcha')
  @ApiOperation({ summary: 'Genera un CAPTCHA: devuelve { token, svg }. El token se envía luego al hacer login.' })
  getCaptcha() {
    return this.captcha.create()
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Iniciar sesión (JWT). Valida CAPTCHA y bloquea tras 3 intentos fallidos (HTTP 429 con remainingSeconds).',
  })
  login(@Body() dto: LoginDto, @ClientInfo() ctx: ClientContext) {
    return this.auth.login(dto, ctx)
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Registrar un usuario (rol Empleado). Rechaza contraseñas débiles y la guarda cifrada (bcrypt).' })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto)
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Solicita un código de recuperación (6 dígitos, un solo uso). La respuesta no revela si la cuenta existe.' })
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto)
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Define una contraseña nueva usando el código recibido.' })
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto)
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cerrar sesión: registra el evento "Salida" en el log de accesos.' })
  logout(@CurrentUser() user: AuthUser, @ClientInfo() ctx: ClientContext) {
    return this.auth.logout(user, ctx)
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Datos del usuario autenticado.' })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id)
  }
}
