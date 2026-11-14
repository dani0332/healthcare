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
  /**
   * A smaller plan already agreed, waiting for the period already paid for to run out.
   *
   * Everything about the account still reports the plan they are on, because they are still
   * on it — this is the only field that says otherwise, and the UI has to carry it or a
   * customer who has agreed to move down sees no sign of it until the day it happens.
   */
  pending_plan: string | null;
  pending_plan_effective_at: string | null;
  pending_plan_name: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  plan_details: SubscriptionPlanResponse;
  /**
   * The account cannot use the application until payment details are provided.
   *
   * Decided on the server so the browser is not the thing holding the gate shut, and so the
   * rule lives in one place rather than being re-derived from status and dates by each
   * caller.
   */
  requires_payment: boolean;
  /** Why, for the screen that has to explain it. */
  access_state: 'active' | 'trialing' | 'trial_expired' | 'payment_required' | 'cancelled' | 'covered_by_account_holder';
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

/**
 * Whether this subscription still entitles the account to use the application.
 *
 * Welluna no longer offers a permanent free tier, so there is nothing to fall back to: an
 * account whose trial ran out without payment details, or whose payment failed, is gated
 * until it has a card on file.
 *
 * A trial that has passed its end date is treated as expired even while Stripe still reports
 * `trialing`. The webhook that moves it on can be minutes or hours late, and during that
 * window the date is the more truthful signal.
 */
function resolveAccess(
  plan: UserPlan,
  status: SubscriptionStatus,
  trialEndsAt: Date | null | undefined,
  now: Date,
): { requires_payment: boolean; access_state: SubscriptionResponse['access_state'] } {
  // Accounts created before the free tier was withdrawn still carry `essential` and a
  // status of active. Without this they would keep unlimited free access for ever, which
  // is the thing being removed.
  if (plan === UserPlan.ESSENTIAL) {
    return { requires_payment: true, access_state: 'payment_required' };
  }

  if (status === SubscriptionStatus.TRIALING) {
    const expired = Boolean(trialEndsAt && trialEndsAt.getTime() <= now.getTime());
    return expired
      ? { requires_payment: true, access_state: 'trial_expired' }
      : { requires_payment: false, access_state: 'trialing' };
  }

  if (status === SubscriptionStatus.ACTIVE) {
    return { requires_payment: false, access_state: 'active' };
  }

  if (status === SubscriptionStatus.CANCELED) {
    return { requires_payment: true, access_state: 'cancelled' };
  }

  // past_due and unpaid
  return { requires_payment: true, access_state: 'payment_required' };
}

export function mapSubscriptionEntity(
  subscription: SubscriptionEntity | null,
  user: UserEntity,
  now: Date = new Date(),
  /** True when this account is a member of somebody else's care circle. */
  coveredByAccountHolder = false,
): SubscriptionResponse {
  const plan = subscription?.plan ?? user.plan ?? UserPlan.ESSENTIAL;
  const status = subscription?.status ?? (plan === UserPlan.ESSENTIAL ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIALING);
  const currentPeriodEnd = subscription?.currentPeriodEnd ?? null;
  // A care circle member is on the account holder's plan and has nothing of their own to
  // pay. Checked before anything else, because their own row would otherwise read as an
  // unpaid account and send them to the payment screen on the day they accepted an invite.
  const access = coveredByAccountHolder
    ? ({ requires_payment: false, access_state: 'covered_by_account_holder' } as const)
    : resolveAccess(plan, status, subscription?.trialEndsAt ?? null, now);

  return {
    ...access,
    id: subscription?.id ?? null,
    plan,
    status,
    billing_period: getBillingPeriod(subscription?.stripePriceId),
    next_billing_date: currentPeriodEnd ? currentPeriodEnd.toISOString() : null,
    trial_ends_at: toIso(subscription?.trialEndsAt),
    current_period_start: toIso(subscription?.currentPeriodStart),
    current_period_end: toIso(subscription?.currentPeriodEnd),
    cancel_at_period_end: subscription?.cancelAtPeriodEnd ?? false,
    pending_plan: subscription?.pendingPlan ?? null,
    pending_plan_effective_at: toIso(subscription?.pendingPlanEffectiveAt),
    pending_plan_name: subscription?.pendingPlan
      ? getSubscriptionPlanDefinition(subscription.pendingPlan).name
      : null,
    stripe_customer_id: subscription?.stripeCustomerId ?? user.stripeCustomerId ?? null,
    stripe_subscription_id: subscription?.stripeSubscriptionId ?? user.stripeSubscriptionId ?? null,
    plan_details: mapSubscriptionPlan(getSubscriptionPlanDefinition(plan)),
  };
}
