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
};

export type SubscriptionUpdateInput = {
  plan: SubscriptionPlanKey;
  billingPeriod?: BillingPeriod;
};

export type CreateCheckoutSessionInput = {
  plan: Exclude<SubscriptionPlanKey, 'essential'>;
  billingPeriod: BillingPeriod;
};

export type CreateCheckoutSessionResponse = {
  clientSecret: string;
  sessionId: string;
};
