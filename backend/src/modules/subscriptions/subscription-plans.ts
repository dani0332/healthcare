import { UserPlan } from '../users/entities/user.enums';

export type SubscriptionPlanDefinition = {
  key: UserPlan;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  annualTotal: number;
  highlighted: boolean;
  badge: string | null;
  features: string[];
};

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

/**
 * The public catalogue used by the pricing page and checkout.
 *
 * Every paid plan includes the same features. The plan size only changes the number of care
 * profiles, Care Circle members, and storage available to the account.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlanDefinition[] = [
  {
    key: UserPlan.SOLO,
    name: 'Solo',
    tagline: 'For one person',
    monthlyPrice: 7.99,
    annualPrice: 7.99,
    annualTotal: 95.88,
    highlighted: false,
    badge: null,
    features: ['1 care profile', 'Up to 5 Care Circle members', '2GB', ...EVERY_PLAN_FEATURES],
  },
  {
    key: UserPlan.DUO,
    name: 'Duo',
    tagline: 'For two people',
    monthlyPrice: 11.99,
    annualPrice: 11.99,
    annualTotal: 143.88,
    highlighted: false,
    badge: null,
    features: ['2 care profiles', 'Up to 10 Care Circle members', '5GB shared', ...EVERY_PLAN_FEATURES],
  },
  {
    key: UserPlan.FAMILY,
    name: 'Family',
    tagline: 'For up to six people',
    monthlyPrice: 19.99,
    annualPrice: 19.99,
    annualTotal: 239.88,
    highlighted: false,
    badge: null,
    features: ['Up to 6 care profiles', 'Unlimited Care Circle members', '10GB shared', ...EVERY_PLAN_FEATURES],
  },
];

export function getSubscriptionPlanDefinition(plan: UserPlan) {
  return SUBSCRIPTION_PLANS.find((definition) => definition.key === plan) ?? SUBSCRIPTION_PLANS[0];
}
