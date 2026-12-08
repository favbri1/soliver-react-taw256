import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AuditModule } from './audit/audit.module'
import { AuthModule } from './auth/auth.module'
import { ClientsModule } from './clients/clients.module'
import { JwtAuthGuard } from './common/guards/jwt-auth.guard'
import { RolesGuard } from './common/guards/roles.guard'
import configuration from './config/configuration'
import { CostumesModule } from './costumes/costumes.module'
import { ALL_ENTITIES } from './entities'
import { HealthModule } from './health/health.module'
import { InventoryModule } from './inventory/inventory.module'
import { PaymentsModule } from './payments/payments.module'
import { RentalsModule } from './rentals/rentals.module'
import { ReportsModule } from './reports/reports.module'
import { ReservationsModule } from './reservations/reservations.module'
import { ReturnsModule } from './returns/returns.module'
import { SeedModule } from './seed/seed.module'
import { UsersModule } from './users/users.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('db.host'),
        port: config.get<number>('db.port'),
        username: config.get<string>('db.user'),
        password: config.get<string>('db.password'),
        database: config.get<string>('db.name'),
        ssl: config.get<boolean>('db.ssl') ? { rejectUnauthorized: false } : false,
        entities: ALL_ENTITIES,
        // Crea/actualiza las tablas solas. Cómodo para el proyecto; en producción real se usan migraciones.
        synchronize: config.get<boolean>('db.sync') ?? false,
        retryAttempts: 10,
        retryDelay: 3000,
      }),
    }),
    // Límite general de peticiones (protege los endpoints públicos). 120 por minuto por IP.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    AuthModule,
    UsersModule,
    AuditModule,
    CostumesModule,
    InventoryModule,
    ClientsModule,
    ReservationsModule,
    RentalsModule,
    ReturnsModule,
    PaymentsModule,
    ReportsModule,
    HealthModule,
    SeedModule,
  ],
  providers: [
    // Orden de ejecución: límite de peticiones → JWT → roles.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
