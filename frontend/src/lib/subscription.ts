import type { BillingPeriod, SubscriptionPlan, SubscriptionPlanKey } from '@/types/subscription';

export const PLAN_ORDER: SubscriptionPlanKey[] = ['essential', 'solo', 'duo', 'family'];

export const FALLBACK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    key: 'essential',
    name: 'Essential',
    tagline: 'For individuals getting started',
    monthly_price: 0,
    annual_price: 0,
    annual_total: 0,
    highlighted: false,
    badge: null,
    features: [
      '1 care profile',
      '2 care circle members',
      'Up to 3 medications',
      '5 upcoming appointments',
      '30-day vitals history',
      '100MB storage',
      'Basic emergency QR card',
      'Daily check-ins and symptom journal',
    ],
  },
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
      'Full emergency QR card',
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
      'Emergency QR for both profiles',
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
  duo: '#7BAE8A',
  family: '#C47A3A',
};

export function getPlan(planKey: SubscriptionPlanKey, plans = FALLBACK_SUBSCRIPTION_PLANS) {
  return plans.find((plan) => plan.key === planKey) ?? FALLBACK_SUBSCRIPTION_PLANS[0];
}

export function getPlanPrice(plan: SubscriptionPlan, billing: BillingPeriod) {
  return billing === 'annual' ? plan.annual_price : plan.monthly_price;
}

export function getSignupHref(plan: SubscriptionPlanKey, billing: BillingPeriod) {
  const params = new URLSearchParams();
  if (plan !== 'essential') {
    params.set('plan', plan);
    params.set('billing', billing);
    params.set('returnTo', getCheckoutHref(plan, billing));
  }

  return params.size > 0 ? `/signup?${params.toString()}` : '/signup';
}

export function getCheckoutHref(plan: SubscriptionPlanKey, billing: BillingPeriod) {
  const params = new URLSearchParams({ plan, billing });
  return `/checkout?${params.toString()}`;
}
