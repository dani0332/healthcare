import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { CheckinsController } from './checkins.controller';
import { CheckinsService } from './checkins.service';
import { DailyCheckinEntity } from './entities/daily-checkin.entity';

@Module({
  imports: [TypeOrmModule.forFeature([DailyCheckinEntity, AuditLogEntity]), ProfilesModule],
  controllers: [CheckinsController],
  providers: [CheckinsService],
  exports: [CheckinsService],
})
export class CheckinsModule {}
