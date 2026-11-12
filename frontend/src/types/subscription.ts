export type SubscriptionPlanKey = 'essential' | 'solo' | 'duo' | 'family';

export type BillingPeriod = 'monthly' | 'annual';

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'unpaid';

export type SubscriptionPlan = {
  key: SubscriptionPlanKey;
  name: string;
  tagline: string;
  monthly_price: number;
  annual_price: number;
  annual_total: number;
  highlighted: boolean;
  badge: string | null;
  features: string[];
};

export type SubscriptionRecord = {
  id: string | null;
  plan: SubscriptionPlanKey;
  status: SubscriptionStatus;
  billing_period: BillingPeriod | null;
  next_billing_date: string | null;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  plan_details: SubscriptionPlan;
  /** The account cannot use the application until payment details are provided. */
  requires_payment: boolean;
  /** Why, so the gate can explain itself rather than just refusing. */
  access_state: 'active' | 'trialing' | 'trial_expired' | 'payment_required' | 'cancelled' | 'covered_by_account_holder';
};

export type SubscriptionUpdateInput = {
  plan: SubscriptionPlanKey;
  billingPeriod?: BillingPeriod;
};

export type CreateCheckoutSessionInput = {
  plan: Exclude<SubscriptionPlanKey, 'essential'>;
  billingPeriod: BillingPeriod;
};

/**
 * `POST /subscriptions/me/change-plan` — moving an existing subscription to another plan.
 *
 * Not the same request as `CreateCheckoutSessionInput`, which buys a *new* subscription.
 * Sending somebody who already pays through checkout gives them a second one.
 */
export type ChangePlanInput = {
  plan: Exclude<SubscriptionPlanKey, 'essential'>;
  billingPeriod: BillingPeriod;
};

export type CreateCheckoutSessionResponse = {
  clientSecret: string;
  sessionId: string;
};

export type PlanLimits = {
  maxProfiles: number | null;
  maxCircleMembersPerProfile: number | null;
  maxMedicationsPerProfile: number | null;
  maxUpcomingAppointments: number | null;
  vitalsHistoryDays: number | null;
  storageBytes: number | null;
  aiMonthlyMessages: number | null;
};

/**
 * What the plan allows against what is used. `null` on a limit means unlimited.
 *
 * `enforced` reflects the platform kill switch: when it is off, limits are reported but not
 * applied, so the UI must not claim a feature is blocked when nothing would block it.
 */
export type PlanUsageResponse = {
  limits: PlanLimits;
  usage: {
    profiles: number;
    medications: number;
    documents: number;
    storageBytes: number;
  };
  enforced: boolean;
};
