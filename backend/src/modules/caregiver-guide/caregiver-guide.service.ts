import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { UserGuideProgressEntity } from '../users/entities/user-guide-progress.entity';
import {
  CAREGIVER_GUIDE_CHECKLIST_CATEGORIES,
  CAREGIVER_GUIDE_RESOURCE_CATEGORY_LABELS,
  CAREGIVER_GUIDE_RESOURCES,
  CAREGIVER_GUIDE_TOTAL_ITEMS,
} from './caregiver-guide.content';

type CaregiverGuideAuditContext = {
  userId: string;
  userEmail: string;
  ipAddress: string | null;
  userAgent: string | null;
};

@Injectable()
export class CaregiverGuideService {
  constructor(
    @InjectRepository(UserGuideProgressEntity)
    private readonly guideProgressRepository: Repository<UserGuideProgressEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async getContent() {
    return {
      checklistCategories: CAREGIVER_GUIDE_CHECKLIST_CATEGORIES,
      resources: CAREGIVER_GUIDE_RESOURCES,
      resourceCategoryLabels: CAREGIVER_GUIDE_RESOURCE_CATEGORY_LABELS,
      totalItems: CAREGIVER_GUIDE_TOTAL_ITEMS,
    };
  }

  async getProgress(userId: string, context: CaregiverGuideAuditContext) {
    const progress = await this.guideProgressRepository.findOne({ where: { userId } });

    await this.logAudit(context, {
      action: 'view_caregiver_guide',
      resourceType: 'caregiver_guide',
      metadata: { completedItemCount: progress?.completedItems?.length ?? 0 },
    });

    return {
      completedItems: progress?.completedItems ?? [],
    };
  }

  async updateProgress(userId: string, completedItems: string[], context: CaregiverGuideAuditContext) {
    const uniqueItems = Array.from(new Set(completedItems.map((item) => item.trim()).filter(Boolean)));
    const existing = await this.guideProgressRepository.findOne({ where: { userId } });

    if (!existing) {
      const created = await this.guideProgressRepository.save(
        this.guideProgressRepository.create({
          userId,
          currentStep: 'welcome',
          completedSteps: [],
          completedItems: uniqueItems,
          lastRoute: '/resources',
        }),
      );

      await this.logAudit(context, {
        action: 'update_caregiver_guide',
        resourceType: 'caregiver_guide',
        metadata: { completedItemCount: created.completedItems.length },
      });

      return { completedItems: created.completedItems };
    }

    existing.completedItems = uniqueItems;
    existing.lastRoute = '/resources';
    const saved = await this.guideProgressRepository.save(existing);

    await this.logAudit(context, {
      action: 'update_caregiver_guide',
      resourceType: 'caregiver_guide',
      metadata: { completedItemCount: saved.completedItems.length },
    });

    return { completedItems: saved.completedItems };
  }

  private async logAudit(
    context: CaregiverGuideAuditContext,
    payload: {
      action: string;
      resourceType: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
