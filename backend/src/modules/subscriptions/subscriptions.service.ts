import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';
import { SubscriptionEntity } from './entities/subscription.entity';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { mapSubscriptionEntity, mapSubscriptionPlans } from './subscriptions.mapper';

type SubscriptionAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  getPlans() {
    return mapSubscriptionPlans();
  }

  async getCurrentSubscription(userId: string, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);

    await this.logAudit(context, {
      action: 'view_subscription',
      resourceType: 'subscription',
      resourceId: subscription?.id ?? null,
      metadata: { plan: subscription?.plan ?? user.plan },
    });

    return mapSubscriptionEntity(subscription, user);
  }

  async updateSubscription(userId: string, dto: UpdateSubscriptionDto, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    const currentPlan = subscription?.plan ?? user.plan;

    if (dto.plan === currentPlan && subscription) {
      return mapSubscriptionEntity(subscription, user);
    }

    const now = new Date();
    const trialEndsAt = dto.plan === UserPlan.ESSENTIAL ? null : this.addDays(now, 14);
    const currentPeriodEnd = dto.plan === UserPlan.ESSENTIAL ? null : this.addDays(now, dto.billingPeriod === 'annual' ? 365 : 30);

    const nextSubscription =
      subscription ??
      this.subscriptionRepository.create({
        userId,
        stripeCustomerId: user.stripeCustomerId,
        stripeSubscriptionId: user.stripeSubscriptionId,
        stripePriceId: null,
      });

    nextSubscription.plan = dto.plan;
    nextSubscription.status = dto.plan === UserPlan.ESSENTIAL ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIALING;
    nextSubscription.trialEndsAt = trialEndsAt;
    nextSubscription.currentPeriodStart = dto.plan === UserPlan.ESSENTIAL ? null : now;
    nextSubscription.currentPeriodEnd = currentPeriodEnd;
    nextSubscription.cancelAtPeriodEnd = false;

    const saved = await this.subscriptionRepository.save(nextSubscription);
    user.plan = dto.plan;
    user.stripeCustomerId = saved.stripeCustomerId;
    user.stripeSubscriptionId = saved.stripeSubscriptionId;
    await this.userRepository.save(user);

    await this.logAudit(context, {
      action: 'update_subscription',
      resourceType: 'subscription',
      resourceId: saved.id,
      metadata: {
        previousPlan: currentPlan,
        plan: dto.plan,
        billingPeriod: dto.billingPeriod ?? null,
        status: saved.status,
      },
    });

    return mapSubscriptionEntity(saved, user);
  }

  async cancelSubscription(userId: string, context: SubscriptionAuditContext) {
    const { user, subscription } = await this.loadUserAndSubscription(userId);
    if (!subscription || subscription.plan === UserPlan.ESSENTIAL) {
      throw new BadRequestException('There is no paid subscription to cancel.');
    }

    subscription.cancelAtPeriodEnd = true;
    subscription.status = SubscriptionStatus.CANCELED;
    const saved = await this.subscriptionRepository.save(subscription);

    await this.logAudit(context, {
      action: 'cancel_subscription',
      resourceType: 'subscription',
      resourceId: saved.id,
      metadata: { plan: saved.plan, currentPeriodEnd: saved.currentPeriodEnd?.toISOString() ?? null },
    });

    return mapSubscriptionEntity(saved, user);
  }

  private addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  private async loadUserAndSubscription(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const subscription = await this.subscriptionRepository.findOne({ where: { userId } });
    return { user, subscription };
  }

  private async logAudit(
    context: SubscriptionAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userFullName ?? context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
