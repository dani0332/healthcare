import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { SubscriptionEntity } from '../subscriptions/entities/subscription.entity';
import { WaitlistEntryEntity } from '../waitlist/entities/waitlist-entry.entity';
import { UserEntity } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [AuthModule, AdminAuthModule, TypeOrmModule.forFeature([
      AuditLogEntity,
      CareProfileEntity,
      DocumentEntity,
      MedicationEntity,
      SubscriptionEntity,
      UserEntity,
      WaitlistEntryEntity,
    ])],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
