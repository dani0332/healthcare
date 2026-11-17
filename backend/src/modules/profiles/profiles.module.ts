import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { StorageModule } from '../storage/storage.module';
import { ProfilePermissionsService } from './profile-permissions.service';
import { ProfileRoleEntity } from './entities/profile-role.entity';
import { CareProfileEntity } from './entities/care-profile.entity';
import { ProfileRolesController } from './profile-roles.controller';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { UsersModule } from '../users/users.module';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';
import { PreventiveCareModule } from '../preventive-care/preventive-care.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [EntitlementsModule, 
    TypeOrmModule.forFeature([
      CareProfileEntity,
      ProfileRoleEntity,
      CareCircleMemberEntity,
      DocumentEntity,
      SymptomJournalEntryEntity,
      AuditLogEntity,
    ]),
    StorageModule,
    UsersModule,
    forwardRef(() => PreventiveCareModule),
  ],
  controllers: [ProfilesController, ProfileRolesController],
  providers: [ProfilesService, ProfilePermissionsService],
  exports: [ProfilesService, ProfilePermissionsService],
})
export class ProfilesModule {}
