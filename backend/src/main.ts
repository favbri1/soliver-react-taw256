import 'reflect-metadata'
import { Logger, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import configuration, { assertSafeConfig } from './config/configuration'

async function bootstrap() {
  const cfg = configuration()
  const warnings = assertSafeConfig(cfg) // en producción rechaza un JWT_SECRET inseguro
  const logger = new Logger('Bootstrap')
  warnings.forEach((w) => logger.warn(w))

  const app = await NestFactory.create<NestExpressApplication>(AppModule)

  // Detrás de nginx / ingress: se confía solo en N proxys (TRUST_PROXY_HOPS) para registrar la IP real
  // en el log de accesos sin que el cliente pueda falsificarla con la cabecera X-Forwarded-For.
  app.set('trust proxy', cfg.trustProxyHops)
  app.disable('x-powered-by')
  app.setGlobalPrefix('api')
  // Las imágenes subidas desde el panel viajan en base64.
  app.useBodyParser('json', { limit: '8mb' })

  app.enableCors({ origin: cfg.corsOrigins, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] })

  // Validación de todos los datos de entrada (DTO): elimina campos no declarados y rechaza los extraños.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))

  // Documentación de la API: Swagger UI en /api/docs
  const swagger = new DocumentBuilder()
    .setTitle('SOLIVER API')
    .setDescription('API de SOLIVER: alquiler y venta de trajes de Caporal. Autenticación con JWT (botón "Authorize").')
    .setVersion('1.0')
    .addBearerAuth()
    .build()
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger), { swaggerOptions: { persistAuthorization: true } })

  app.enableShutdownHooks()
  await app.listen(cfg.port, '0.0.0.0')
  logger.log(`API lista en http://localhost:${cfg.port}/api  ·  Swagger en /api/docs`)
}

bootstrap()
