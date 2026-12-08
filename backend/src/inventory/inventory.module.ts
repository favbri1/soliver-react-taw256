import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Costume, Piece } from '../entities'
import { InventoryController } from './inventory.controller'
import { InventoryService } from './inventory.service'

@Module({
  imports: [TypeOrmModule.forFeature([Costume, Piece])],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class InventoryModule {}
