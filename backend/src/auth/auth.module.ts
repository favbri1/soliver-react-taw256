import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AuditModule } from '../audit/audit.module'
import { LoginAttempt, PasswordReset } from '../entities'
import { MailModule } from '../mail/mail.module'
import { UsersModule } from '../users/users.module'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { CaptchaService } from './captcha.service'

@Module({
  imports: [
    // JwtModule global: lo usan AuthService, CaptchaService y el JwtAuthGuard global.
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.secret'),
        signOptions: { expiresIn: config.get<string>('jwt.expiresIn') ?? '8h' },
      }),
    }),
    TypeOrmModule.forFeature([LoginAttempt, PasswordReset]),
    UsersModule,
    AuditModule,
    MailModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, CaptchaService],
  exports: [AuthService],
})
export class AuthModule {}
