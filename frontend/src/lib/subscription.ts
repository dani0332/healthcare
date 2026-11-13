import type { BillingPeriod, SubscriptionPlan, SubscriptionPlanKey } from '@/types/subscription';

/** Cheapest first. Essential is retained only for legacy accounts. */
export const PLAN_ORDER: SubscriptionPlanKey[] = ['solo', 'duo', 'family'];

const EVERY_PLAN_FEATURES = [
  'Role-based access controls',
  'Unlimited medications with FDA autocomplete',
  'Drug interaction checker',
  'Full appointment and vitals history',
  'Adherence tracking',
  'Preventive care tracking',
  'Shared appointment calendar',
  'Tasks and care reminders',
  'Contacts management',
  'Cross-profile care coordination',
  'Advanced analytics and trends',
  'Printable care reports',
  'PDF export',
  'Audit logs',
  'LunaTag™ for every profile',
];

/** Used while the plans endpoint is unavailable. Mirrors the public pricing copy. */
export const FALLBACK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    key: 'solo',
    name: 'Solo',
    tagline: 'For one person',
    monthly_price: 7.99,
    annual_price: 7.99,
    annual_total: 95.88,
    highlighted: false,
    badge: null,
    features: ['1 care profile', 'Up to 5 Care Circle members', '2GB', ...EVERY_PLAN_FEATURES],
  },
  {
    key: 'duo',
    name: 'Duo',
    tagline: 'For two people',
    monthly_price: 11.99,
    annual_price: 11.99,
    annual_total: 143.88,
    highlighted: false,
    badge: null,
    features: ['2 care profiles', 'Up to 10 Care Circle members', '5GB shared', ...EVERY_PLAN_FEATURES],
  },
  {
    key: 'family',
    name: 'Family',
    tagline: 'For up to six people',
    monthly_price: 19.99,
    annual_price: 19.99,
    annual_total: 239.88,
    highlighted: false,
    badge: null,
    features: ['Up to 6 care profiles', 'Unlimited Care Circle members', '10GB shared', ...EVERY_PLAN_FEATURES],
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

export function annualSavingPercent(plan: SubscriptionPlan) {
  if (!plan.monthly_price || plan.annual_price >= plan.monthly_price) return 0;
  return Math.round((1 - plan.annual_price / plan.monthly_price) * 100);
}

export function maxAnnualSavingPercent(plans: SubscriptionPlan[]) {
  return plans.reduce((best, plan) => Math.max(best, annualSavingPercent(plan)), 0);
}

export function getSignupHref(plan: SubscriptionPlanKey, billing: BillingPeriod) {
  const params = new URLSearchParams({ plan, billing });
  return `/signup?${params.toString()}`;
}

export function getCheckoutHref(plan: SubscriptionPlanKey, billing: BillingPeriod) {
  const params = new URLSearchParams({ plan, billing });
  return `/checkout?${params.toString()}`;
}
