import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { MedicationScheduleModule } from '../medication-schedule/medication-schedule.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { StorageModule } from '../storage/storage.module';
import { MedicationDoseEntity } from './entities/medication-dose.entity';
import { MedicationEntity } from './entities/medication.entity';
import { MedicationsController } from './medications.controller';
import { UserEntity } from '../users/entities/user.entity';
import { MedicationsService } from './medications.service';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { PlatformConfigModule } from '../platform-config/platform-config.module';

@Module({
  imports: [PlatformConfigModule, EntitlementsModule, 
    TypeOrmModule.forFeature([MedicationEntity, MedicationDoseEntity, AuditLogEntity, UserEntity]),
    ProfilesModule,
    StorageModule,
    MedicationScheduleModule,
  ],
  controllers: [MedicationsController],
  providers: [MedicationsService],
  exports: [MedicationsService],
})
export class MedicationsModule {}
