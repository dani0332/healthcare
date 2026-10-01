import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { UserEntity } from '../users/entities/user.entity';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { StripeEventEntity } from './entities/stripe-event.entity';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { StripeClient } from './stripe.client';

@Module({
  imports: [TypeOrmModule.forFeature([
      AuditLogEntity,
      SubscriptionEntity,
      SubscriptionPlanEntity,
      StripeEventEntity,
      UserEntity,
    ])],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, StripeClient],
  exports: [SubscriptionsService, StripeClient],
})
export class SubscriptionsModule {}
