import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AppointmentEntity } from '../appointments/entities/appointment.entity';
import { BillEntity } from '../bills/entities/bill.entity';
import { CareFeedNoteEntity } from '../care-feed/entities/care-feed-note.entity';
import { DailyCheckinEntity } from '../checkins/entities/daily-checkin.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { PreventiveCareEntity } from '../preventive-care/entities/preventive-care.entity';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';
import { TodoEntity } from '../todos/entities/todo.entity';
import { VitalEntity } from '../vitals/entities/vital.entity';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { PlatformConfigModule } from '../platform-config/platform-config.module';

@Module({
  imports: [PlatformConfigModule, 
    TypeOrmModule.forFeature([
      AuditLogEntity,
      AppointmentEntity,
      BillEntity,
      CareFeedNoteEntity,
      DailyCheckinEntity,
      ContactEntity,
      DocumentEntity,
      MedicationEntity,
      PreventiveCareEntity,
      SymptomJournalEntryEntity,
      TodoEntity,
      VitalEntity,
    ]),
  ],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
