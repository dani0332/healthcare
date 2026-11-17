import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { MedicationScheduleModule } from '../medication-schedule/medication-schedule.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { QrVisibilityEntity } from './entities/qr-visibility.entity';
import { QrController } from './qr.controller';
import { QrService } from './qr.service';

@Module({
  imports: [TypeOrmModule.forFeature([QrVisibilityEntity, CareProfileEntity, MedicationEntity, DocumentEntity, AuditLogEntity]), ProfilesModule, NotificationsModule, StorageModule, MedicationScheduleModule],
  controllers: [QrController],
  providers: [QrService],
  exports: [QrService],
})
export class QrModule {}
