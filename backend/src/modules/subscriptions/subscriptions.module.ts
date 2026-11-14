import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { UserEntity } from '../users/entities/user.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { StripeEventEntity } from './entities/stripe-event.entity';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { StripeClient } from './stripe.client';
import { PlatformConfigModule } from '../platform-config/platform-config.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TrialReminderService } from './trial-reminder.service';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { UserPreferencesEntity } from '../users/entities/user-preferences.entity';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [
    // Supplies FeatureFlagsService for the subscription_checkout kill switch.
    // PlatformConfigModule is a leaf module, so this adds no transitive dependency.
    PlatformConfigModule,
    // Supplies EmailService for the trial-ending reminder.
    NotificationsModule,
    // Supplies the profile-count check that refuses a downgrade the account does not fit.
    // Entitlements is a leaf (repositories and PlatformConfigModule only), so this closes
    // no cycle — the dependency runs one way, from the feature to the limit.
    EntitlementsModule,
    TypeOrmModule.forFeature([
      AuditLogEntity,
      SubscriptionEntity,
      SubscriptionPlanEntity,
      StripeEventEntity,
      UserEntity,
      // Needed to tell whether this account is covered by somebody else's plan: a member of
      // another family's circle who owns no care profile of their own.
      CareCircleMemberEntity,
      CareProfileEntity,
      // Only to move the account off a care profile that has just been archived.
      UserPreferencesEntity,
    ]),
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, StripeClient, TrialReminderService],
  exports: [SubscriptionsService, StripeClient],
})
export class SubscriptionsModule {}
