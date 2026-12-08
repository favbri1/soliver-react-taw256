import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Piece, Rental, Reservation, ReturnRecord } from '../entities'
import { ReturnsController } from './returns.controller'
import { ReturnsService } from './returns.service'

@Module({
  imports: [TypeOrmModule.forFeature([ReturnRecord, Rental, Reservation, Piece])],
  controllers: [ReturnsController],
  providers: [ReturnsService],
})
export class ReturnsModule {}
