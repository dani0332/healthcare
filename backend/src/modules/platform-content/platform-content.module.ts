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
  providers: [ContentBlocksService, CatalogsService, PlansAdminService],
  exports: [ContentBlocksService, CatalogsService],
})
export class PlatformContentModule {}
