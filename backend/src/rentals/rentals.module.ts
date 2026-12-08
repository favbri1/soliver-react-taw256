import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Rental } from '../entities'
import { RentalsController } from './rentals.controller'
import { RentalsService } from './rentals.service'

@Module({ imports: [TypeOrmModule.forFeature([Rental])], controllers: [RentalsController], providers: [RentalsService] })
export class RentalsModule {}
