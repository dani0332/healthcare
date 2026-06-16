import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AppointmentEntity } from '../appointments/entities/appointment.entity';
import { CareFeedNoteEntity } from '../care-feed/entities/care-feed-note.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { VitalEntity } from '../vitals/entities/vital.entity';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLogEntity, AppointmentEntity, CareFeedNoteEntity, DocumentEntity, MedicationEntity, VitalEntity])],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
