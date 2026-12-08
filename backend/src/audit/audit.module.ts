import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AccessLog } from '../entities'
import { AuditController } from './audit.controller'
import { AuditService } from './audit.service'

@Module({
  imports: [TypeOrmModule.forFeature([AccessLog])],
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
