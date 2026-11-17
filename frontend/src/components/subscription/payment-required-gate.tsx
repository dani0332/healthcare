'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BrandLogo } from '@/components/layout/brand-logo';
import { authRoutes, checkoutRoutes } from '@/lib/routes';
import { FALLBACK_SUBSCRIPTION_PLANS, getCheckoutHref, getPlanPrice, maxAnnualSavingPercent } from '@/lib/subscription';
import { useGetCurrentSubscriptionQuery, useGetSubscriptionPlansQuery } from '@/store/api/subscriptionApi';
import type { BillingPeriod } from '@/types/subscription';

const HEADLINE: Record<string, { title: string; body: string }> = {
  trial_expired: {
    title: 'Your free trial has ended',
    body: 'Add a payment method to carry on using Welluna. Everything you have recorded is kept exactly as you left it.',
  },
  payment_required: {
    title: 'We could not take payment',
    body: 'Your last payment did not go through. Update your card to restore access. Everything you have recorded is kept exactly as you left it.',
  },
  cancelled: {
    title: 'Your subscription has ended',
    body: 'Choose a plan to pick up where you left off. Everything you have recorded is kept exactly as you left it.',
  },
};

/**
 * The paywall shown when an account has no active subscription.
 *
 * Welluna no longer offers a free tier, so there is nothing to fall back to: an account
 * whose trial ran out, whose payment failed, or which cancelled is held here until it has a
 * card on file.
 *
 * Three things are deliberately still reachable from behind it. Signing out, because
 * trapping somebody in a screen with no exit is not a paywall, it is a bug. Settings, so the
 * account can be managed or closed — an account somebody cannot leave is a support ticket
 * and, in some jurisdictions, a legal problem. And the public LunaTag emergency card, which
 * is not gated at all: it lives outside the signed-in application and a first responder
 * scanning it has no subscription and no account.
 *
 * The gate is told what to do by the server, not by inspecting dates here. The browser is
 * not the thing that should be deciding whether somebody has paid.
 */
export function PaymentRequiredGate() {
  const { data: subscription } = useGetCurrentSubscriptionQuery();
  const { data: planData } = useGetSubscriptionPlansQuery();
  const [billing, setBilling] = useState<BillingPeriod>('annual');

  const plans = planData && planData.length > 0 ? planData : FALLBACK_SUBSCRIPTION_PLANS;
  // Read off the plans rather than written here: the badge said a flat "Save 20%",
  // which was true of Solo alone -- Duo saves 29% and Family 33%.
  const savingLabel = `Save up to ${maxAnnualSavingPercent(plans)}%`;

  const copy = useMemo(
    () => HEADLINE[subscription?.access_state ?? 'payment_required'] ?? HEADLINE.payment_required,
    [subscription?.access_state],
  );

  return (
    <main className="min-h-screen bg-[#F5F8F6] px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-4xl">
        <div className="flex justify-center">
          <BrandLogo href={authRoutes.dashboard} ariaLabel="Welluna" imageClassName="w-[150px]" />
        </div>

        <section className="mt-8 rounded-2xl border border-[#E8B86D]/60 bg-[#FEF7E8] px-5 py-6 text-center sm:px-8">
          <h1 className="font-display text-2xl font-semibold text-[#7a5312] sm:text-3xl">{copy.title}</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#7a5312]">{copy.body}</p>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
          <span className={billing === 'monthly' ? 'font-medium text-[#1A2E22]' : 'text-[#5C6D5F]'}>Monthly</span>
          <button
            type="button"
            onClick={() => setBilling((value) => (value === 'annual' ? 'monthly' : 'annual'))}
            className={`relative h-6 w-10 rounded-full transition ${billing === 'annual' ? 'bg-[#108135]' : 'bg-[#D8CEC2]'}`}
            aria-label="Toggle billing period"
          >
            <span
              className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition ${
                billing === 'annual' ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <span className={billing === 'annual' ? 'font-semibold text-[#1A2E22]' : 'text-[#5C6D5F]'}>
            Annual <span className="ml-1 rounded-[2px] bg-[#EBF4EE] px-1.5 py-0.5 text-[10px] text-[#2D6A4F]">{savingLabel}</span>
          </span>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const price = getPlanPrice(plan, billing);
            const isCurrent = plan.key === subscription?.plan;

            return (
              <article
                key={plan.key}
                className={`flex flex-col rounded-xl border bg-white p-5 ${
                  plan.highlighted ? 'border-[#108135]' : 'border-[#DDE7E1]'
                }`}
              >
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-[#1E2E28]">{plan.name}</h2>
                    {isCurrent ? (
                      <span className="rounded-md bg-[#F5F8F6] px-2 py-0.5 text-[11px] font-semibold text-[#43584B]">
                        Previous plan
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm leading-5 text-[#778E88]">{plan.tagline}</p>
                  <p className="mt-3 text-2xl font-semibold text-[#1A2E22]">
                    ${price}
                    <span className="text-sm font-normal text-[#778E88]">/mo</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#789087]">billed {billing === 'annual' ? 'annually' : 'monthly'}</p>

                  <ul className="mt-4 space-y-1.5 text-sm text-[#43584B]">
                    {plan.features.slice(0, 4).map((feature) => (
                      <li key={feature} className="flex gap-2">
                        <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8CBD99]" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={getCheckoutHref(plan.key, billing)}
                  className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-4 text-sm font-semibold text-white transition hover:bg-[#0D6D2D]"
                >
                  Continue with {plan.name}
                </Link>
              </article>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-sm">
          <Link href={checkoutRoutes.list} className="font-semibold text-[#108135] hover:underline">
            Add a payment method
          </Link>
          {/* Deliberately reachable from behind the gate: an account somebody cannot manage
              or close is a support ticket, and one they cannot sign out of is a bug. */}
          <Link href={authRoutes.settings} className="text-[#5C6D5F] hover:underline">
            Account settings
          </Link>
          <Link href={authRoutes.userLogin} className="text-[#5C6D5F] hover:underline">
            Sign out
          </Link>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-[#789087]">
          Your care records are safe and unchanged. Nothing is deleted while a subscription is inactive.
        </p>
      </div>
    </main>
  );
}
