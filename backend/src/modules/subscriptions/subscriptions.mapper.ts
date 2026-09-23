import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';
import { BillingPeriod } from './dto/update-subscription.dto';
import { SubscriptionEntity } from './entities/subscription.entity';
import { getSubscriptionPlanDefinition, SUBSCRIPTION_PLANS } from './subscription-plans';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';

export type SubscriptionPlanResponse = {
  key: string;
  name: string;
  tagline: string;
  monthly_price: number;
  annual_price: number;
  annual_total: number;
  highlighted: boolean;
  badge: string | null;
  features: string[];
};

export type SubscriptionResponse = {
  id: string | null;
  plan: string;
  status: string;
  billing_period: 'monthly' | 'annual' | null;
  next_billing_date: string | null;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  plan_details: SubscriptionPlanResponse;
};

function toIso(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getBillingPeriod(priceId: string | null | undefined): BillingPeriod | null {
  if (!priceId) return null;
  if (
    priceId === process.env.STRIPE_SOLO_ANNUAL_PRICE_ID ||
    priceId === process.env.STRIPE_DUO_ANNUAL_PRICE_ID ||
    priceId === process.env.STRIPE_FAMILY_ANNUAL_PRICE_ID
  ) {
    return BillingPeriod.ANNUAL;
  }
  if (
    priceId === process.env.STRIPE_SOLO_MONTHLY_PRICE_ID ||
    priceId === process.env.STRIPE_DUO_MONTHLY_PRICE_ID ||
    priceId === process.env.STRIPE_FAMILY_MONTHLY_PRICE_ID
  ) {
    return BillingPeriod.MONTHLY;
  }
  return null;
}

export function mapSubscriptionPlan(plan: (typeof SUBSCRIPTION_PLANS)[number]): SubscriptionPlanResponse {
  return {
    key: plan.key,
    name: plan.name,
    tagline: plan.tagline,
    monthly_price: plan.monthlyPrice,
    annual_price: plan.annualPrice,
    annual_total: plan.annualTotal,
    highlighted: plan.highlighted,
    badge: plan.badge,
    features: plan.features,
  };
}

export function mapSubscriptionPlanEntity(plan: SubscriptionPlanEntity): SubscriptionPlanResponse {
  return {
    key: plan.key,
    // numeric columns come back from pg as strings; the API contract is a number.
    monthly_price: Number(plan.monthlyPrice),
    annual_price: Number(plan.annualPrice),
    annual_total: Number(plan.annualTotal),
    name: plan.name,
    tagline: plan.tagline,
    highlighted: plan.highlighted,
    badge: plan.badge,
    features: plan.features ?? [],
  };
}

export function mapSubscriptionPlans() {
  return SUBSCRIPTION_PLANS.map((plan) => mapSubscriptionPlan(plan));
}

export function mapSubscriptionEntity(subscription: SubscriptionEntity | null, user: UserEntity): SubscriptionResponse {
  const plan = subscription?.plan ?? user.plan ?? UserPlan.ESSENTIAL;
  const status = subscription?.status ?? (plan === UserPlan.ESSENTIAL ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIALING);
  const currentPeriodEnd = subscription?.currentPeriodEnd ?? null;

  return {
    id: subscription?.id ?? null,
    plan,
    status,
    billing_period: getBillingPeriod(subscription?.stripePriceId),
    next_billing_date: currentPeriodEnd ? currentPeriodEnd.toISOString() : null,
    trial_ends_at: toIso(subscription?.trialEndsAt),
    current_period_start: toIso(subscription?.currentPeriodStart),
    current_period_end: toIso(subscription?.currentPeriodEnd),
    cancel_at_period_end: subscription?.cancelAtPeriodEnd ?? false,
    stripe_customer_id: subscription?.stripeCustomerId ?? user.stripeCustomerId ?? null,
    stripe_subscription_id: subscription?.stripeSubscriptionId ?? user.stripeSubscriptionId ?? null,
    plan_details: mapSubscriptionPlan(getSubscriptionPlanDefinition(plan)),
  };
}
