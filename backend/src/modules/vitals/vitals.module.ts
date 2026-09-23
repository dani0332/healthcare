import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { VitalEntity } from './entities/vital.entity';
import { VitalsController } from './vitals.controller';
import { VitalsService } from './vitals.service';
import { PlatformConfigModule } from '../platform-config/platform-config.module';
import { VitalThresholdsService } from './vital-thresholds.service';

@Module({
  imports: [PlatformConfigModule, TypeOrmModule.forFeature([VitalEntity, AuditLogEntity]), ProfilesModule],
  controllers: [VitalsController],
  providers: [VitalThresholdsService, VitalsService],
  exports: [VitalsService],
})
export class VitalsModule {}
