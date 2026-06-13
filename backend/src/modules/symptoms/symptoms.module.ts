import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { SymptomJournalEntryEntity } from './entities/symptom-journal-entry.entity';
import { SymptomsController } from './symptoms.controller';
import { SymptomsService } from './symptoms.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SymptomJournalEntryEntity, AuditLogEntity]),
    ProfilesModule,
    CloudinaryModule,
  ],
  controllers: [SymptomsController],
  providers: [SymptomsService],
  exports: [SymptomsService],
})
export class SymptomsModule {}
