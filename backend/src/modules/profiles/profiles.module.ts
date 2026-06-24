import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { StorageModule } from '../storage/storage.module';
import { CareProfileEntity } from './entities/care-profile.entity';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { UsersModule } from '../users/users.module';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CareProfileEntity,
      CareCircleMemberEntity,
      DocumentEntity,
      SymptomJournalEntryEntity,
      AuditLogEntity,
    ]),
    StorageModule,
    UsersModule,
  ],
  controllers: [ProfilesController],
  providers: [ProfilesService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
