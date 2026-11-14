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
  /**
   * A smaller plan already agreed, waiting for the period already paid for to run out.
   *
   * Everything else about the account still reports the plan they are on, because they are
   * still on it. This is the only field that says otherwise.
   */
  pending_plan: SubscriptionPlanKey | null;
  pending_plan_effective_at: string | null;
  pending_plan_name: string | null;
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

/**
 * What moving down to a given plan would actually do, across all three limits that bite.
 *
 * Returned whole by `GET /subscriptions/me/downgrade-preview`. The shape is the server's —
 * the choice the person makes here is checked against these same numbers when they confirm,
 * and a second copy computed in the browser is how those two end up disagreeing.
 */
export type DowngradePreview = {
  plan: SubscriptionPlanKey;
  planName: string;
  currentPlan: SubscriptionPlanKey;
  /** When it would take hold: the end of the period already paid for. */
  effectiveAt: string | null;
  limits: {
    maxProfiles: number | null;
    maxCircleMembersPerProfile: number | null;
    storageBytes: number | null;
  };
  profiles: {
    allowed: number | null;
    current: number;
    /** How many would be archived if nothing is chosen. Never a count of deletions. */
    overBy: number;
    items: Array<{
      id: string;
      fullName: string;
      relationship: string;
      isSelf: boolean;
      circleMembers: number;
    }>;
  };
  circleMembers: {
    allowedPerProfile: number | null;
    byProfile: Array<{
      profileId: string;
      profileName: string;
      current: number;
      overBy: number;
      members: Array<{ id: string; fullName: string | null; email: string; role: string; status: string }>;
    }>;
  };
  storage: {
    allowed: number | null;
    used: number;
    /** Bytes beyond the allowance. Blocks new uploads; deletes nothing. */
    overBy: number;
  };
};

/** Agreeing to the smaller plan, and saying what stays active when it arrives. */
export type ScheduleDowngradeInput = {
  plan: Exclude<SubscriptionPlanKey, 'essential'>;
  billingPeriod: BillingPeriod;
  /** The care profiles that stay active. The rest are archived — read-only, intact. */
  keepProfileIds: string[];
  /** The Care Circle members that stay active. The rest are paused, not removed. */
  keepCircleMemberIds: string[];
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
    /** Parked by a downgrade. They keep their storage but not a profile seat. */
    archivedProfiles?: number;
    medications: number;
    documents: number;
    storageBytes: number;
  };
  enforced: boolean;
};
