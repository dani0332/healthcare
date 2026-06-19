'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { getApiErrorMessage } from '@/lib/api-client';
import { formatDisplayDate } from '@/lib/date';
import { FALLBACK_SUBSCRIPTION_PLANS, getPlan, PLAN_COLORS } from '@/lib/subscription';
import {
  useCancelSubscriptionMutation,
  useGetCurrentSubscriptionQuery,
  useGetSubscriptionPlansQuery,
  useUpdateSubscriptionMutation,
} from '@/store/api/subscriptionApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';

function statusLabel(status: string) {
  return status.replace(/_/g, ' ');
}

export function SubscriptionSection() {
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const { data: planData } = useGetSubscriptionPlansQuery();
  const plans = planData && planData.length > 0 ? planData : FALLBACK_SUBSCRIPTION_PLANS;
  const { data: subscription, isLoading, error } = useGetCurrentSubscriptionQuery();
  const [updateSubscription, updateState] = useUpdateSubscriptionMutation();
  const [cancelSubscription, cancelState] = useCancelSubscriptionMutation();
  const currentPlanKey = (subscription?.plan ?? user?.plan ?? 'essential') as SubscriptionPlanKey;
  const currentPlan = getPlan(currentPlanKey, plans);
  const isFreePlan = currentPlanKey === 'essential';

  const helperText = useMemo(() => {
    if (subscription?.cancel_at_period_end) {
      return `Cancellation scheduled. Access continues through ${formatDisplayDate(subscription.current_period_end)}.`;
    }

    if (subscription?.trial_ends_at) {
      return `Free trial ends ${formatDisplayDate(subscription.trial_ends_at)}.`;
    }

    if (subscription?.next_billing_date) {
      return `Next billing date: ${formatDisplayDate(subscription.next_billing_date)}.`;
    }

    return isFreePlan ? 'Free forever. No card is required.' : 'Payment details and invoices are managed securely through Stripe.';
  }, [isFreePlan, subscription]);

  const submitPlan = async (plan: SubscriptionPlanKey, billingPeriod: BillingPeriod) => {
    if (plan !== 'essential') {
      router.push(`/checkout?plan=${encodeURIComponent(plan)}&billing=${encodeURIComponent(billingPeriod)}`);
      return;
    }

    await updateSubscription({ plan, billingPeriod }).unwrap();
  };

  return (
    <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Subscription</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Plan and billing
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#5c6d5f]">Manage your WellunaCare tier and billing status.</p>
        </div>
        <Link href="/pricing" className="inline-flex h-10 items-center justify-center rounded-full border border-[#E8E0D8] px-4 text-sm font-bold text-[#1A2E22] hover:border-[#7BAE8A]">
          View all plans
        </Link>
      </div>

      <div className="mt-6 rounded-lg border border-[#E8E0D8] bg-[#F9F6F2] p-5">
        {isLoading ? (
          <p className="text-sm text-[#5C6D5F]">Loading subscription...</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={{ backgroundColor: PLAN_COLORS[currentPlanKey] }}>
                {currentPlan.name}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-bold capitalize text-[#5C6D5F]">{statusLabel(subscription?.status ?? 'active')}</span>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#5C6D5F]">{currentPlan.tagline}</p>
            <p className="mt-1 text-sm font-semibold text-[#1A2E22]">{helperText}</p>
          </>
        )}
      </div>

      {error ? <p className="mt-4 text-sm font-semibold text-[#A32D2D]">{getApiErrorMessage(error, 'Could not load subscription.')}</p> : null}
      {updateState.error ? <p className="mt-4 text-sm font-semibold text-[#A32D2D]">{getApiErrorMessage(updateState.error, 'Could not update plan.')}</p> : null}
      {cancelState.error ? <p className="mt-4 text-sm font-semibold text-[#A32D2D]">{getApiErrorMessage(cancelState.error, 'Could not cancel plan.')}</p> : null}

      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => {
          const selected = plan.key === currentPlanKey;
          const paid = plan.key !== 'essential';

          return (
            <div key={plan.key} className={`rounded-lg border p-4 ${selected ? 'border-[#7BAE8A] bg-[#F6FBF7]' : 'border-[#E8E0D8] bg-white'}`}>
              <p className="font-semibold text-[#1A2E22]">{plan.name}</p>
              <p className="mt-1 min-h-10 text-xs leading-5 text-[#5C6D5F]">{plan.tagline}</p>
              <p className="mt-3 text-sm font-bold text-[#1A2E22]">{plan.monthly_price === 0 ? 'Free' : `$${plan.annual_price}/mo annual`}</p>
              <button
                type="button"
                disabled={selected || updateState.isLoading}
                onClick={() => void submitPlan(plan.key, paid ? 'annual' : 'monthly')}
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full bg-[#1A2E22] px-3 text-sm font-bold text-white transition hover:bg-[#274131] disabled:cursor-not-allowed disabled:bg-[#D8CEC2]"
              >
                {selected ? 'Current plan' : paid ? 'Choose plan' : 'Switch to free'}
              </button>
            </div>
          );
        })}
      </div>

      {!isFreePlan ? (
        <button
          type="button"
          disabled={cancelState.isLoading || subscription?.cancel_at_period_end}
          onClick={() => void cancelSubscription().unwrap()}
          className="mt-5 inline-flex h-10 items-center justify-center rounded-full border border-[#E8E0D8] px-4 text-sm font-bold text-[#A32D2D] transition hover:border-[#A32D2D] disabled:cursor-not-allowed disabled:text-[#8B7D6D]"
        >
          {subscription?.cancel_at_period_end ? 'Cancellation scheduled' : 'Cancel plan'}
        </button>
      ) : null}

      <p className="mt-5 text-xs leading-5 text-[#5C6D5F]">
        Payment details and invoices are managed securely through Stripe. For billing changes that need a person, contact support@getwelluna.com.
      </p>
    </section>
  );
}
