import { EmbeddedCheckout } from '@/components/subscription/embedded-checkout';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function readPlan(value: string | undefined): SubscriptionPlanKey {
  return value === 'solo' || value === 'duo' || value === 'family' ? value : 'duo';
}

function readBilling(value: string | undefined): BillingPeriod {
  return value === 'monthly' || value === 'annual' ? value : 'annual';
}

export default async function CheckoutPage({ searchParams }: Props) {
  const params = await searchParams;
  const plan = readPlan(readParam(params.plan));
  const billingPeriod = readBilling(readParam(params.billing));

  return (
    <main className="mx-auto w-full max-w-5xl">
      <EmbeddedCheckout plan={plan} billingPeriod={billingPeriod} />
    </main>
  );
}
