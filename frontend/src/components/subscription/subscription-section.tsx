'use client';

import Link from 'next/link';
import { getApiErrorMessage } from '@/lib/api-client';
import { formatDisplayDate } from '@/lib/date';
import { FALLBACK_SUBSCRIPTION_PLANS, getPlan, PLAN_COLORS } from '@/lib/subscription';
import { useCancelSubscriptionMutation, useGetCurrentSubscriptionQuery, useGetSubscriptionPlansQuery } from '@/store/api/subscriptionApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import type { SubscriptionPlanKey } from '@/types/subscription';

export function SubscriptionSection() {
  const user = useAppSelector(selectAuthUser);
  const { data: remotePlans } = useGetSubscriptionPlansQuery();
  const plans = remotePlans?.length ? remotePlans : FALLBACK_SUBSCRIPTION_PLANS;
  const { data: subscription, isLoading, error } = useGetCurrentSubscriptionQuery();
  const [cancelSubscription, cancelState] = useCancelSubscriptionMutation();
  const currentPlanKey = (subscription?.plan ?? user?.plan ?? 'essential') as SubscriptionPlanKey;
  const plan = getPlan(currentPlanKey, plans);
  const isFreePlan = currentPlanKey === 'essential';
  const isTrial = Boolean(subscription?.trial_ends_at);
  const description = `${plan.features.slice(0, 3).join(' · ')}`;

  return (
    <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
      <h2 className="font-display text-lg text-[#1A2E22]">Subscription</h2>
      <p className="mt-1 text-sm text-[#5C6D5F]">Manage your WellunaCare plan and billing.</p>

      <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#F9F6F2] p-4">
        {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading subscription...</p> : (
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: PLAN_COLORS[currentPlanKey] }}>{plan.name}</span>
              {isTrial ? <span className="rounded-full bg-[#FDF3EC] px-2 py-0.5 text-xs font-medium text-[#C47A3A]">Free trial</span> : null}
            </div>
            <p className="mt-2 text-sm text-[#5C6D5F]">{description}</p>
            {isFreePlan ? <p className="mt-1 text-sm text-[#5C6D5F]">Free forever</p> : subscription?.billing_period ? <p className="mt-1 text-sm font-medium text-[#1A2E22]">${subscription.billing_period === 'annual' ? plan.annual_price : plan.monthly_price}/mo <span className="ml-1 text-xs font-normal text-[#5C6D5F]">billed {subscription.billing_period}</span></p> : null}
            {subscription?.next_billing_date && !isTrial ? <p className="mt-3 text-xs text-[#5C6D5F]">Next billing date: {formatDisplayDate(subscription.next_billing_date)}</p> : null}
            {subscription?.trial_ends_at ? <p className="mt-3 text-xs font-medium text-[#C47A3A]">Trial ends {formatDisplayDate(subscription.trial_ends_at)} — choose a plan to continue</p> : null}
            {subscription?.cancel_at_period_end ? <p className="mt-3 text-xs font-medium text-[#C47A3A]">Cancellation scheduled. Access continues through {formatDisplayDate(subscription.current_period_end)}.</p> : null}
          </div>
        )}
      </div>

      {error ? <p className="mt-3 text-sm font-medium text-[#A32D2D]">{getApiErrorMessage(error, 'Could not load subscription.')}</p> : null}
      {cancelState.error ? <p className="mt-3 text-sm font-medium text-[#A32D2D]">{getApiErrorMessage(cancelState.error, 'Could not cancel plan.')}</p> : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/pricing" className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C]">{isFreePlan ? 'Upgrade plan' : 'Change plan'}</Link>
        {!isFreePlan ? <button type="button" disabled={cancelState.isLoading || subscription?.cancel_at_period_end} onClick={() => void cancelSubscription().unwrap()} className="rounded-full border border-[#E8E0D8] px-4 py-2 text-sm font-medium text-[#5C6D5F] hover:border-[#A32D2D] hover:text-[#A32D2D] disabled:opacity-60">{subscription?.cancel_at_period_end ? 'Cancellation scheduled' : cancelState.isLoading ? 'Cancelling...' : 'Cancel plan'}</button> : null}
      </div>

      <p className="mt-4 text-xs text-[#5C6D5F]">Billing is managed securely via Stripe. To update payment details or view invoices, contact <a href="mailto:support@getkincare.com" className="text-[#7BAE8A] underline underline-offset-2">support@getkincare.com</a>.</p>
    </section>
  );
}
