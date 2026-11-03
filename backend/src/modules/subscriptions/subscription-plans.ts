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

/**
 * The plans a visitor can choose.
 *
 * Essential is deliberately absent. Welluna no longer offers a permanent free tier, so it is
 * not something anybody can select or be moved onto; `UserPlan.ESSENTIAL` survives only as
 * the stored value on accounts created before that decision, and those accounts are gated
 * like any other without a paid subscription.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlanDefinition[] = [
  {
    key: UserPlan.SOLO,
    name: 'Solo',
    tagline: 'Less than a monthly prescription copay',
    monthlyPrice: 9.99,
    annualPrice: 7.99,
    annualTotal: 95.88,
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
    key: UserPlan.DUO,
    name: 'Duo',
    tagline: 'Per family, not per person',
    monthlyPrice: 16.99,
    annualPrice: 11.99,
    annualTotal: 143.88,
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
    key: UserPlan.FAMILY,
    name: 'Family',
    tagline: 'Less than one hour of care coordination',
    monthlyPrice: 29.99,
    annualPrice: 19.99,
    annualTotal: 239.88,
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

export function getSubscriptionPlanDefinition(plan: UserPlan) {
  return SUBSCRIPTION_PLANS.find((definition) => definition.key === plan) ?? SUBSCRIPTION_PLANS[0];
}
