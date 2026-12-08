import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Costume, Piece } from '../entities'
import { CostumesController } from './costumes.controller'
import { CostumesService } from './costumes.service'

@Module({
  imports: [TypeOrmModule.forFeature([Costume, Piece])],
  controllers: [CostumesController],
  providers: [CostumesService],
  exports: [CostumesService],
})
export class CostumesModule {}
