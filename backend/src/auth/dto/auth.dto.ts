import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class LoginDto {
  /** Usuario o correo. */
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  username: string

  @IsString()
  @MinLength(1)
  @MaxLength(64)
  password: string

  /** Token que devolvió GET /auth/captcha. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  captchaToken?: string

  /** Texto que el usuario leyó en la imagen. */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  captchaAnswer?: string
}

export class RegisterDto {
  @IsString()
  @MaxLength(80)
  fullName: string

  @IsString()
  @MaxLength(50)
  username: string

  @IsEmail()
  @MaxLength(100)
  email: string

  @IsString()
  @MaxLength(64)
  password: string
}

export class ForgotPasswordDto {
  /** Usuario o correo. */
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  identifier: string
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  identifier: string

  /** Código de 6 dígitos. */
  @IsString()
  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos.' })
  code: string

  @IsString()
  @MaxLength(64)
  newPassword: string
}
