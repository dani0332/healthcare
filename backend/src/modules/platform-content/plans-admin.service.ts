import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { SubscriptionPlanEntity, SubscriptionPlanLimits } from '../subscriptions/entities/subscription-plan.entity';
import { StripePriceReconciler } from './stripe-price-reconciler';

const LIMIT_KEYS: (keyof SubscriptionPlanLimits)[] = [
  'maxProfiles',
  'maxCircleMembersPerProfile',
  'maxMedicationsPerProfile',
  'maxUpcomingAppointments',
  'vitalsHistoryDays',
  'storageBytes',
  'aiMonthlyMessages',
];

@Injectable()
export class PlansAdminService {
  private readonly logger = new Logger(PlansAdminService.name);

  constructor(
    @InjectRepository(SubscriptionPlanEntity)
    private readonly planRepository: Repository<SubscriptionPlanEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly priceReconciler: StripePriceReconciler,
  ) {}

  async list() {
    const plans = await this.planRepository.find({ order: { sortOrder: 'ASC' } });

    // What the editor shows is not what Stripe charges — Stripe prices are immutable, so the
    // two diverge the moment someone edits a price here without creating a new Stripe price.
    // Surfaced per plan so the console can show it rather than letting it go unnoticed.
    const reconciliation = await this.priceReconciler.reconcile(
      plans.map((plan) => ({
        key: plan.key,
        monthlyPrice: Number(plan.monthlyPrice),
        annualPrice: Number(plan.annualPrice),
      })),
    );

    return {
      plans: plans.map((plan) => ({
        stripe: reconciliation[plan.key] ?? null,
        key: plan.key,
        name: plan.name,
        tagline: plan.tagline,
        monthlyPrice: Number(plan.monthlyPrice),
        annualPrice: Number(plan.annualPrice),
        annualTotal: Number(plan.annualTotal),
        highlighted: plan.highlighted,
        badge: plan.badge,
        features: plan.features ?? [],
        limits: plan.limits,
        isPublic: plan.isPublic,
        sortOrder: plan.sortOrder,
        updatedAt: plan.updatedAt?.toISOString() ?? null,
      })),
    };
  }

  /**
   * Validates a limits payload. `null` is a meaningful value here (unlimited) and must
   * survive the round trip, so it is checked rather than coerced away.
   */
  private normalizeLimits(raw: Partial<SubscriptionPlanLimits> | undefined, current: SubscriptionPlanLimits) {
    if (!raw) {
      return current;
    }

    const next: SubscriptionPlanLimits = { ...current };

    for (const key of LIMIT_KEYS) {
      if (!(key in raw)) {
        continue;
      }

      const value = raw[key];

      if (value === null) {
        next[key] = null;
        continue;
      }

      const numeric = Number(value);
      if (!Number.isFinite(numeric) || numeric < 0) {
        throw new BadRequestException(`${key} must be a number of 0 or more, or null for unlimited.`);
      }

      next[key] = Math.floor(numeric);
    }

    return next;
  }

  async update(
    key: string,
    dto: {
      name?: string;
      tagline?: string;
      monthlyPrice?: number;
      annualPrice?: number;
      annualTotal?: number;
      highlighted?: boolean;
      badge?: string | null;
      features?: string[];
      limits?: Partial<SubscriptionPlanLimits>;
      isPublic?: boolean;
    },
    context: AdminAuditContext,
  ) {
    const plan = await this.planRepository.findOne({ where: { key: key as SubscriptionPlanEntity['key'] } });
    if (!plan) {
      throw new NotFoundException('Plan not found.');
    }

    for (const priceField of ['monthlyPrice', 'annualPrice', 'annualTotal'] as const) {
      const value = dto[priceField];
      if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
        throw new BadRequestException(`${priceField} must be 0 or more.`);
      }
    }

    const previous = {
      monthlyPrice: Number(plan.monthlyPrice),
      annualPrice: Number(plan.annualPrice),
      limits: plan.limits,
      isPublic: plan.isPublic,
    };

    plan.name = dto.name?.trim() || plan.name;
    plan.tagline = dto.tagline?.trim() || plan.tagline;
    if (dto.monthlyPrice !== undefined) plan.monthlyPrice = dto.monthlyPrice.toFixed(2);
    if (dto.annualPrice !== undefined) plan.annualPrice = dto.annualPrice.toFixed(2);
    if (dto.annualTotal !== undefined) plan.annualTotal = dto.annualTotal.toFixed(2);
    if (dto.highlighted !== undefined) plan.highlighted = dto.highlighted;
    if (dto.badge !== undefined) plan.badge = dto.badge?.trim() || null;
    if (dto.features) plan.features = dto.features.map((feature) => feature.trim()).filter(Boolean);
    if (dto.isPublic !== undefined) plan.isPublic = dto.isPublic;
    plan.limits = this.normalizeLimits(dto.limits, plan.limits);
    plan.updatedByAdminId = context.adminUserId;

    const saved = await this.planRepository.save(plan);

    // Price and limit changes affect what customers are charged and what they can do, so the
    // before/after is recorded explicitly rather than just "plan updated".
    await this.audit(context, 'subscription_plan_updated', key, {
      from: previous,
      to: {
        monthlyPrice: Number(saved.monthlyPrice),
        annualPrice: Number(saved.annualPrice),
        limits: saved.limits,
        isPublic: saved.isPublic,
      },
    });

    return this.list();
  }

  private async audit(context: AdminAuditContext, action: string, planKey: string, metadata: Record<string, unknown>) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType: 'subscription_plan',
          resourceId: null,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { planKey, ...metadata },
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write plan audit entry "${action}": ${(error as Error).message}`);
    }
  }
}
