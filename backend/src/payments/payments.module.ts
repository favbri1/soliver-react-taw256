import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Payment, Reservation } from '../entities'
import { PaymentsController } from './payments.controller'
import { PaymentsService } from './payments.service'

@Module({ imports: [TypeOrmModule.forFeature([Payment, Reservation])], controllers: [PaymentsController], providers: [PaymentsService] })
export class PaymentsModule {}
