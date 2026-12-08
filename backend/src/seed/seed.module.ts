import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Client, Costume, Payment, Piece, Rental, Reservation, ReturnRecord } from '../entities'
import { UsersModule } from '../users/users.module'
import { SeedService } from './seed.service'

@Module({
  imports: [TypeOrmModule.forFeature([Costume, Piece, Client, Reservation, Rental, ReturnRecord, Payment]), UsersModule],
  providers: [SeedService],
})
export class SeedModule {}
