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
 *
 * ## `monthlyPrice` and `annualPrice` are different numbers, deliberately
 *
 * `monthlyPrice` is what somebody paying month to month is charged each month.
 * `annualPrice` is the *per-month equivalent* of the annual plan, shown beside it so the
 * saving is legible; the sum actually taken once a year is `annualTotal`.
 *
 * They have been set equal to each other twice now, which looks harmless and is not: the
 * site then advertises the annual rate to monthly customers and Stripe charges the real one,
 * so every monthly subscriber is billed more than the page promised. That is the direction
 * that produces chargebacks rather than a quiet rounding complaint.
 *
 * The figures below are the ones configured in Stripe on 16 November 2026 — $9.99, $16.99
 * and $29.99 a month — and `npm run stripe:check-prices` fails the build if the two ever
 * drift apart again. Run it rather than editing these by eye.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlanDefinition[] = [
  {
    key: UserPlan.SOLO,
    name: 'Solo',
    tagline: 'For one person',
    monthlyPrice: 9.99,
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
    monthlyPrice: 16.99,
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
    monthlyPrice: 29.99,
    annualPrice: 19.99,
    annualTotal: 239.88,
    highlighted: false,
    badge: null,
    features: ['Up to 6 care profiles', 'Unlimited Care Circle members', '10GB shared', ...EVERY_PLAN_FEATURES],
  },
];

/**
 * Which way a plan change goes.
 *
 * Needed because the two directions are different operations with different rules: an
 * upgrade applies immediately and Stripe prorates it, a downgrade waits for the end of the
 * period already paid for and prorates nothing. Deciding that from the limits would be
 * ambiguous — a plan can allow more of one thing and less of another — so the order is
 * stated once, here, rather than inferred at each call site.
 *
 * Essential sits below the paid plans: it is what an account falls back to when nothing is
 * entitling it, so moving to it is the steepest downgrade there is.
 */
const PLAN_RANK: Record<UserPlan, number> = {
  [UserPlan.ESSENTIAL]: 0,
  [UserPlan.SOLO]: 1,
  [UserPlan.DUO]: 2,
  [UserPlan.FAMILY]: 3,
};

export function planRank(plan: UserPlan) {
  return PLAN_RANK[plan] ?? 0;
}

/** True when `target` sits below `current` — the case that waits for the period to end. */
export function isDowngrade(current: UserPlan, target: UserPlan) {
  return planRank(target) < planRank(current);
}

export function getSubscriptionPlanDefinition(plan: UserPlan) {
  return SUBSCRIPTION_PLANS.find((definition) => definition.key === plan) ?? SUBSCRIPTION_PLANS[0];
}
