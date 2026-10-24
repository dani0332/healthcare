'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FALLBACK_SUBSCRIPTION_PLANS, getCheckoutHref, getPlanPrice, getSignupHref } from '@/lib/subscription';
import { useGetSubscriptionPlansQuery } from '@/store/api/subscriptionApi';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import type { BillingPeriod } from '@/types/subscription';

export function PricingCards() {
  const [billing, setBilling] = useState<BillingPeriod>('annual');
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { data } = useGetSubscriptionPlansQuery();
  // Essential is included. Filtering it out left every button on this page pointing at
  // checkout, so a visitor who did not want to enter card details had no route in at all —
  // the free plan existed, new accounts default to it, and nothing offered it.
  const plans = data && data.length > 0 ? data : FALLBACK_SUBSCRIPTION_PLANS;

  return (
    <div className="mt-16 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] sm:mt-20">
      <div className="mb-10 flex flex-wrap items-center justify-center gap-3 text-[14px] sm:mb-12">
        <span className={`font-medium ${billing === 'monthly' ? 'text-[#1A2E22]' : 'text-[#5C6D5F]'}`}>Monthly</span>
        <button
          type="button"
          onClick={() => setBilling((value) => (value === 'annual' ? 'monthly' : 'annual'))}
          className={`relative h-6 w-10 rounded-full transition ${billing === 'annual' ? 'bg-[#108135]' : 'bg-[#D8CEC2]'}`}
          aria-label="Toggle billing period"
        >
          <span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition ${billing === 'annual' ? 'translate-x-4' : 'translate-x-0'}`} />
        </button>
        <span className={`text-sm font-semibold ${billing === 'annual' ? 'text-[#1A2E22]' : 'text-[#5C6D5F]'}`}>
          Annual <span className="ml-1 rounded-[2px] bg-[#EBF4EE] px-1.5 py-0.5 text-[10px] text-[#2D6A4F]">Save 20%</span>
        </span>
      </div>

      <div className="grid items-stretch gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))] md:gap-6">
        {plans.map((plan) => {
          const price = getPlanPrice(plan, billing);
          const href = isAuthenticated
            ? plan.key === 'essential'
              ? '/dashboard'
              : getCheckoutHref(plan.key, billing)
            : getSignupHref(plan.key, billing);

          return (
            <article
              key={plan.key}
              className={`relative flex min-h-[600px] flex-col rounded-[14px] border bg-white p-6 shadow-[0_8px_26px_rgba(25,57,39,0.045)] transition hover:-translate-y-1 hover:shadow-[0_16px_35px_rgba(30,46,40,0.10)] sm:p-8 lg:min-h-[680px] lg:p-8 ${
                plan.highlighted ? 'border-[#108135]' : 'border-[#E1EAE4]'
              }`}
            >
              <div className="flex-1">
                <h2 className={`text-[24px] font-semibold tracking-[-0.6px] lg:text-[26px] ${plan.highlighted ? 'text-[#108135]' : 'text-[#1E2E28]'}`}>
                  {plan.name}
                </h2>
                <p className="mt-2 min-h-10 text-[14px] leading-[1.4] text-[#778E88] lg:text-[15px]">{plan.tagline}</p>
                <p className="mt-2 text-[14px] font-medium text-[#6B9C7A]">
                  {plan.key === 'essential' ? 'Free forever, no card needed' : '14 Days Free Trial'}
                </p>
                <div className="mt-8 flex items-baseline gap-1">
                  {price === 0 ? (
                    <span className="text-[32px] font-bold text-[#1E2E28]">Free</span>
                  ) : (
                    <>
                      <span className={`text-[32px] font-bold ${plan.highlighted ? 'text-[#108135]' : 'text-[#1E2E28]'}`}>${price}</span>
                      <span className="text-[14px] text-[#1E2E28]">/month</span>
                    </>
                  )}
                </div>
                {billing === 'annual' && plan.annual_total > 0 ? <p className="mt-1 text-[12px] text-[#1E2E28]">${plan.annual_total}/year</p> : null}
                <ul className="mt-8 space-y-3.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-3 text-[14px] leading-[1.4] text-[#1E2E28]">
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#108135]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={href}
                className={`mt-8 inline-flex h-12 w-full items-center justify-center rounded-[6px] px-4 text-[14px] font-semibold transition ${
                  plan.highlighted ? 'bg-[#108135] text-white hover:bg-[#0D6D2D]' : 'border border-[#E1EAE4] text-[#1E2E28] hover:border-[#108135] hover:bg-[#F6FBF7]'
                }`}
              >
                {plan.key === 'essential' ? 'Start Free' : 'Start Free Trial'}
              </Link>
            </article>
          );
        })}
      </div>

      <p className="mx-auto mt-7 max-w-3xl text-center text-[13px] leading-6 text-[#8AA198]">
        Add-ons are available on paid plans: extra profiles, storage packs, and one-time care report exports.
      </p>
    </div>
  );
}
