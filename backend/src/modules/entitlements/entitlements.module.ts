import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { PlatformConfigModule } from '../platform-config/platform-config.module';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { SubscriptionPlanEntity } from '../subscriptions/entities/subscription-plan.entity';
import { UserEntity } from '../users/entities/user.entity';
import { EntitlementsService } from './entitlements.service';

/**
 * A leaf, like `MedicationScheduleModule`. It imports repositories and `PlatformConfigModule`
 * (for the enforcement kill switch) and nothing else — every feature module that enforces a
 * limit imports *this*, so it must never import one of them back.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      SubscriptionPlanEntity,
      CareProfileEntity,
      CareCircleMemberEntity,
      MedicationEntity,
      DocumentEntity,
    ]),
    PlatformConfigModule,
  ],
  providers: [EntitlementsService],
  exports: [EntitlementsService],
})
export class EntitlementsModule {}
