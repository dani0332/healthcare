import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { SubscriptionPlanEntity } from '../subscriptions/entities/subscription-plan.entity';
import { CatalogsService } from './catalogs.service';
import { ContentBlocksService } from './content-blocks.service';
import { ContentPublicController } from './content.public.controller';
import { ContentBlockEntity } from './entities/content-block.entity';
import { GuideDocumentEntity } from './entities/guide-document.entity';
import { MedicationFrequencyEntity } from './entities/medication-frequency.entity';
import { PreventiveCareRuleEntity } from './entities/preventive-care-rule.entity';
import { PlansAdminService } from './plans-admin.service';
import { PlatformContentController } from './platform-content.controller';
import { StripePriceReconciler } from './stripe-price-reconciler';
import { StripeClient } from '../subscriptions/stripe.client';

/**
 * A leaf, like `PlatformConfigModule`: repositories only. Feature modules that read a
 * catalog import this one, so it must never import one of them back.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ContentBlockEntity,
      MedicationFrequencyEntity,
      PreventiveCareRuleEntity,
      GuideDocumentEntity,
      SubscriptionPlanEntity,
      AuditLogEntity,
    ]),
  ],
  controllers: [PlatformContentController, ContentPublicController],
  providers: [
    ContentBlocksService,
    CatalogsService,
    PlansAdminService,
    StripePriceReconciler,
    // Provided directly rather than by importing SubscriptionsModule. StripeClient holds no
    // dependencies of its own — it reads the environment and owns an SDK instance — so this
    // keeps the leaf property above intact. Importing the subscriptions module here would
    // make every feature module that reads a catalog depend on billing.
    StripeClient,
  ],
  exports: [ContentBlocksService, CatalogsService],
})
export class PlatformContentModule {}
