import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { BillingPeriod, UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { mapSubscriptionEntity, mapSubscriptionPlans, mapSubscriptionPlanEntity } from './subscriptions.mapper';

type SubscriptionAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

type StripeCheckoutSession = {
  id: string;
  client_secret: string | null;
  customer: string | null;
  subscription: string | null;
  metadata?: Record<string, string>;
};

type StripeSubscription = {
  id: string;
  customer: string;
  status: string;
  cancel_at_period_end?: boolean;
  current_period_start?: number;
  current_period_end?: number;
  trial_end?: number | null;
  metadata?: Record<string, string>;
  items?: { data?: Array<{ price?: { id?: string; recurring?: { interval?: string } } }> };
};

type StripeEvent = {
  type: string;
  data: { object: unknown };
};

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(SubscriptionPlanEntity)
    private readonly planRepository: Repository<SubscriptionPlanEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  /**
   * Plans come from the database now, so pricing and copy are editable from the admin console
   * without a deploy. `subscription-plans.ts` remains only as the fallback for an environment
   * whose plan table has not been seeded yet.
   */
  async getPlans() {
    const rows = await this.planRepository.find({ where: { isPublic: true }, order: { sortOrder: 'ASC' } });

    if (rows.length === 0) {
      return mapSubscriptionPlans();
    }

    return rows.map((row) => mapSubscriptionPlanEntity(row));
  }

  async createEmbeddedCheckoutSession(userId: string, userEmail: string, dto: CreateCheckoutSessionDto, context: SubscriptionAuditContext) {
    if (dto.plan === UserPlan.ESSENTIAL) {
      throw new BadRequestException('The Essential plan does not require checkout.');
    }

    const { user } = await this.loadUserAndSubscription(userId);
    const priceId = this.getPriceId(dto.plan, dto.billingPeriod);
    const customerId = await this.ensureStripeCustomer(user, userEmail);
    const env = getEnvironment();
    const returnUrl = `${env.frontendUrl.replace(/\/+$/, '')}/settings?billing=return&session_id={CHECKOUT_SESSION_ID}`;

    const body = new URLSearchParams();
    body.set('mode', 'subscription');
    body.set('ui_mode', 'embedded');
    body.set('customer', customerId);
    body.set('line_items[0][price]', priceId);
    body.set('line_items[0][quantity]', '1');
    body.set('return_url', returnUrl);
    body.set('metadata[userId]', userId);
    body.set('metadata[plan]', dto.plan);
    body.set('metadata[billingPeriod]', dto.billingPeriod);
    body.set('subscription_data[metadata][userId]', userId);
    body.set('subscription_data[metadata][plan]', dto.plan);
    body.set('subscription_data[metadata][billingPeriod]', dto.billingPeriod);
    body.set('allow_promotion_codes', 'true');

    const session = await this.stripeRequest<StripeCheckoutSession>('POST', '/checkout/sessions', body);
    if (!session.client_secret) {
      throw new InternalServerErrorException('Stripe did not return an embedded checkout client secret.');
    }

    await this.logAudit(context, {
      action: 'create_checkout_session',
      resourceType: 'subscription',
      resourceId: null,
      metadata: { plan: dto.plan, billingPeriod: dto.billingPeriod, priceId, stripeSessionId: session.id },
    });

    return { clientSecret: session.client_secret, sessionId: session.id };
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

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !signature) {
      throw new UnauthorizedException('Missing Stripe webhook signature.');
    }

    const event = this.verifyWebhookEvent(rawBody, signature);

    if (event.type === 'checkout.session.completed') {
      await this.handleCheckoutCompleted(event.data.object as StripeCheckoutSession);
      return { received: true };
    }

    if (event.type.startsWith('customer.subscription.')) {
      await this.syncStripeSubscription(event.data.object as StripeSubscription);
      return { received: true };
    }

    if (event.type === 'invoice.payment_failed') {
      await this.markInvoiceSubscription(event.data.object, SubscriptionStatus.PAST_DUE);
      return { received: true };
    }

    if (event.type === 'invoice.payment_succeeded') {
      await this.markInvoiceSubscription(event.data.object, SubscriptionStatus.ACTIVE);
      return { received: true };
    }

    return { received: true };
  }

  private addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  private getPriceId(plan: UserPlan, billingPeriod: BillingPeriod) {
    const env = getEnvironment();
    const prices: Record<string, string> = {
      [`${UserPlan.SOLO}:${BillingPeriod.MONTHLY}`]: env.stripeSoloMonthlyPriceId,
      [`${UserPlan.SOLO}:${BillingPeriod.ANNUAL}`]: env.stripeSoloAnnualPriceId,
      [`${UserPlan.DUO}:${BillingPeriod.MONTHLY}`]: env.stripeDuoMonthlyPriceId,
      [`${UserPlan.DUO}:${BillingPeriod.ANNUAL}`]: env.stripeDuoAnnualPriceId,
      [`${UserPlan.FAMILY}:${BillingPeriod.MONTHLY}`]: env.stripeFamilyMonthlyPriceId,
      [`${UserPlan.FAMILY}:${BillingPeriod.ANNUAL}`]: env.stripeFamilyAnnualPriceId,
    };

    const priceId = prices[`${plan}:${billingPeriod}`];
    if (!priceId) {
      throw new BadRequestException('Stripe price is not configured for this plan.');
    }
    return priceId;
  }

  private getPlanForPriceId(priceId: string | null | undefined) {
    if (!priceId) return UserPlan.ESSENTIAL;
    const env = getEnvironment();
    const mapping: Record<string, UserPlan> = {
      [env.stripeSoloMonthlyPriceId]: UserPlan.SOLO,
      [env.stripeSoloAnnualPriceId]: UserPlan.SOLO,
      [env.stripeDuoMonthlyPriceId]: UserPlan.DUO,
      [env.stripeDuoAnnualPriceId]: UserPlan.DUO,
      [env.stripeFamilyMonthlyPriceId]: UserPlan.FAMILY,
      [env.stripeFamilyAnnualPriceId]: UserPlan.FAMILY,
    };
    return mapping[priceId] ?? UserPlan.ESSENTIAL;
  }

  private toSubscriptionStatus(status: string) {
    if (status === 'trialing') return SubscriptionStatus.TRIALING;
    if (status === 'past_due') return SubscriptionStatus.PAST_DUE;
    if (status === 'canceled') return SubscriptionStatus.CANCELED;
    if (status === 'unpaid') return SubscriptionStatus.UNPAID;
    return SubscriptionStatus.ACTIVE;
  }

  private fromUnix(value: number | null | undefined) {
    return typeof value === 'number' ? new Date(value * 1000) : null;
  }

  private async ensureStripeCustomer(user: UserEntity, userEmail: string) {
    if (user.stripeCustomerId) {
      return user.stripeCustomerId;
    }

    const body = new URLSearchParams();
    body.set('email', userEmail);
    if (user.fullName) body.set('name', user.fullName);
    body.set('metadata[userId]', user.id);

    const customer = await this.stripeRequest<{ id: string }>('POST', '/customers', body);
    user.stripeCustomerId = customer.id;
    await this.userRepository.save(user);
    return customer.id;
  }

  private async stripeRequest<T>(method: 'GET' | 'POST', path: string, body?: URLSearchParams) {
    const env = getEnvironment();
    if (!env.stripeSecretKey) {
      throw new InternalServerErrorException('Stripe is not configured on the server.');
    }

    const response = await fetch(`https://api.stripe.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${env.stripeSecretKey}`,
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      body,
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: { message?: string } };

    if (!response.ok) {
      throw new BadRequestException(data.error?.message || 'Stripe request failed.');
    }

    return data as T;
  }

  private verifyWebhookEvent(rawBody: Buffer, signature: string) {
    const env = getEnvironment();
    if (!env.stripeWebhookSecret) {
      throw new InternalServerErrorException('Stripe webhook secret is not configured.');
    }

    const parts = Object.fromEntries(
      signature.split(',').map((part) => {
        const [key, value] = part.split('=');
        return [key, value];
      }),
    );
    const timestamp = parts.t;
    const expected = parts.v1;
    if (!timestamp || !expected) {
      throw new UnauthorizedException('Invalid Stripe webhook signature.');
    }

    const payload = `${timestamp}.${rawBody.toString('utf8')}`;
    const actual = createHmac('sha256', env.stripeWebhookSecret).update(payload).digest('hex');
    const actualBuffer = Buffer.from(actual);
    const expectedBuffer = Buffer.from(expected);

    if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
      throw new UnauthorizedException('Invalid Stripe webhook signature.');
    }

    return JSON.parse(rawBody.toString('utf8')) as StripeEvent;
  }

  private async handleCheckoutCompleted(session: StripeCheckoutSession) {
    const userId = session.metadata?.userId;
    if (!userId || !session.subscription) return;

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) return;

    user.stripeCustomerId = session.customer ?? user.stripeCustomerId;
    user.stripeSubscriptionId = session.subscription;
    await this.userRepository.save(user);
  }

  private async syncStripeSubscription(stripeSubscription: StripeSubscription) {
    const priceId = stripeSubscription.items?.data?.[0]?.price?.id ?? null;
    const plan = this.getPlanForPriceId(priceId);
    const user = await this.findUserForStripeSubscription(stripeSubscription);
    if (!user) return;

    const subscription =
      (await this.subscriptionRepository.findOne({ where: { userId: user.id } })) ??
      this.subscriptionRepository.create({ userId: user.id });

    subscription.stripeCustomerId = stripeSubscription.customer;
    subscription.stripeSubscriptionId = stripeSubscription.id;
    subscription.stripePriceId = priceId;
    subscription.plan = plan;
    subscription.status = this.toSubscriptionStatus(stripeSubscription.status);
    subscription.currentPeriodStart = this.fromUnix(stripeSubscription.current_period_start);
    subscription.currentPeriodEnd = this.fromUnix(stripeSubscription.current_period_end);
    subscription.trialEndsAt = this.fromUnix(stripeSubscription.trial_end);
    subscription.cancelAtPeriodEnd = Boolean(stripeSubscription.cancel_at_period_end);

    await this.subscriptionRepository.save(subscription);

    user.plan = plan;
    user.stripeCustomerId = stripeSubscription.customer;
    user.stripeSubscriptionId = stripeSubscription.id;
    await this.userRepository.save(user);
  }

  private async findUserForStripeSubscription(stripeSubscription: StripeSubscription) {
    const userId = stripeSubscription.metadata?.userId;
    if (userId) {
      const user = await this.userRepository.findOne({ where: { id: userId } });
      if (user) return user;
    }

    return this.userRepository.findOne({ where: { stripeCustomerId: stripeSubscription.customer } });
  }

  private async markInvoiceSubscription(invoice: unknown, status: SubscriptionStatus) {
    const record = invoice as { subscription?: string | null };
    if (!record.subscription) return;

    const subscription = await this.subscriptionRepository.findOne({ where: { stripeSubscriptionId: record.subscription } });
    if (!subscription) return;
    subscription.status = status;
    await this.subscriptionRepository.save(subscription);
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
