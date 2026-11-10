import type { BillingPeriod, SubscriptionPlan, SubscriptionPlanKey } from '@/types/subscription';

/** Cheapest first. Essential is gone: Welluna no longer offers a permanent free tier. */
export const PLAN_ORDER: SubscriptionPlanKey[] = ['solo', 'duo', 'family'];

/**
 * Used when the plans endpoint has not answered yet.
 *
 * Mirrors the server's catalogue, which no longer contains Essential — offering a free plan
 * here while the server refuses it would show a choice that cannot be made.
 */
export const FALLBACK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    key: 'solo',
    name: 'Solo',
    tagline: 'Less than a monthly prescription copay',
    monthly_price: 9.99,
    annual_price: 7.99,
    annual_total: 95.88,
    highlighted: false,
    badge: null,
    features: [
      '1 care profile',
      'Up to 5 care circle members',
      'Unlimited medications with FDA autocomplete',
      'Drug interaction checker',
      'Full appointment and vitals history',
      'Adherence tracking',
      'Preventive care tracking',
      '2GB storage with PDF export',
      'Full LunaTag™',
      'AI assistant, 50 messages per month',
    ],
  },
  {
    key: 'duo',
    name: 'Duo',
    tagline: 'Per family, not per person',
    monthly_price: 16.99,
    annual_price: 11.99,
    annual_total: 143.88,
    highlighted: true,
    badge: 'Most popular',
    features: [
      '2 care profiles',
      'Up to 10 care circle members',
      'Shared appointment calendar',
      'Cross-profile care coordination',
      'Tasks and care reminders',
      'Contacts management',
      '5GB shared storage',
      'LunaTag™ for both profiles',
      'AI assistant, 100 messages per month',
    ],
  },
  {
    key: 'family',
    name: 'Family',
    tagline: 'Less than one hour of care coordination',
    monthly_price: 29.99,
    annual_price: 19.99,
    annual_total: 239.88,
    highlighted: false,
    badge: null,
    features: [
      'Up to 6 care profiles',
      'Unlimited care circle members',
      'Role-based access controls',
      'Advanced analytics and trends',
      'Printable care reports',
      'Audit logs',
      '10GB shared storage',
      'AI assistant, 200 messages per month',
      'Priority support and early access',
    ],
  },
];

export const PLAN_COLORS: Record<SubscriptionPlanKey, string> = {
  essential: '#5C6D5F',
  solo: '#1A5FA0',
  duo: '#3B6B4E',
  family: '#C47A3A',
};

export function getPlan(planKey: SubscriptionPlanKey, plans = FALLBACK_SUBSCRIPTION_PLANS) {
  return plans.find((plan) => plan.key === planKey) ?? FALLBACK_SUBSCRIPTION_PLANS[0];
}

export function getPlanPrice(plan: SubscriptionPlan, billing: BillingPeriod) {
  return billing === 'annual' ? plan.annual_price : plan.monthly_price;
}

/**
 * What paying annually actually saves on one plan, as a whole percentage.
 *
 * Zero when a plan has no monthly price to save against, so a free tier never advertises a
 * discount.
 */
export function annualSavingPercent(plan: SubscriptionPlan) {
  if (!plan.monthly_price || plan.annual_price >= plan.monthly_price) return 0;
  return Math.round((1 - plan.annual_price / plan.monthly_price) * 100);
}

/**
 * The best saving on offer, for the badge beside the Monthly/Annual toggle.
 *
 * The badge used to read a hardcoded "Save 20%", which was true of Solo alone: Duo saves 29%
 * and Family 33%. A fixed number beside prices that move is a claim nobody is checking, so
 * it is read off the plans instead -- and worded "up to", because it is the best of the
 * three rather than what every tier gives.
 */
export function maxAnnualSavingPercent(plans: SubscriptionPlan[]) {
  return plans.reduce((best, plan) => Math.max(best, annualSavingPercent(plan)), 0);
}

/**
 * The signup link for a chosen plan.
 *
 * The plan is carried through so registration can start its trial, but there is deliberately
 * no `returnTo` pointing at checkout. Sending it there meant a brand new account's first
 * screen was Stripe asking for $143.88 — during what is supposed to be a free trial with no
 * card required. Registration leads to onboarding and the dashboard; checkout is where the
 * trial ends, not where it begins.
 */
export function getSignupHref(plan: SubscriptionPlanKey, billing: BillingPeriod) {
  const params = new URLSearchParams({ plan, billing });
  return `/signup?${params.toString()}`;
}

export function getCheckoutHref(plan: SubscriptionPlanKey, billing: BillingPeriod) {
  const params = new URLSearchParams({ plan, billing });
  return `/checkout?${params.toString()}`;
}
