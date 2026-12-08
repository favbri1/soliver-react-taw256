import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as nodemailer from 'nodemailer'

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name)

  constructor(private readonly config: ConfigService) {}

  /** Envía el código de recuperación. Sin SMTP_HOST no se envía nada (solo se avisa en el log). */
  async sendResetCode(to: string, name: string, code: string, minutes: number): Promise<void> {
    const host = this.config.get<string>('mail.host')
    if (!host) {
      this.logger.warn(`SMTP no configurado: no se envió el código de recuperación a ${to}.`)
      return
    }
    const port = this.config.get<number>('mail.port') ?? 587
    const user = this.config.get<string>('mail.user')
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass: this.config.get<string>('mail.pass') } : undefined,
    })
    await transporter.sendMail({
      from: this.config.get<string>('mail.from'),
      to,
      subject: 'SOLIVER · Código para recuperar tu contraseña',
      text: `Hola ${name}, tu código de verificación es ${code}. Vence en ${minutes} minutos y solo sirve una vez. Si no lo solicitaste, ignora este mensaje.`,
      html: `<p>Hola ${name},</p><p>Tu código de verificación es <b style="font-size:20px;letter-spacing:4px">${code}</b>.</p><p>Vence en ${minutes} minutos y solo sirve una vez. Si no lo solicitaste, ignora este mensaje.</p>`,
    })
  }
}
