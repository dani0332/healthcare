import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { UserGuideProgressEntity } from '../users/entities/user-guide-progress.entity';
import { CaregiverGuideController } from './caregiver-guide.controller';
import { CaregiverGuideService } from './caregiver-guide.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserGuideProgressEntity, AuditLogEntity])],
  controllers: [CaregiverGuideController],
  providers: [CaregiverGuideService],
})
export class CaregiverGuideModule {}
