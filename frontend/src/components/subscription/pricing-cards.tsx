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
  const plans = data && data.length > 0 ? data : FALLBACK_SUBSCRIPTION_PLANS;

  return (
    <div className="mt-10">
      <div className="mb-8 flex items-center justify-center gap-3">
        <span className={`text-sm font-semibold ${billing === 'monthly' ? 'text-[#1A2E22]' : 'text-[#5C6D5F]'}`}>Monthly</span>
        <button
          type="button"
          onClick={() => setBilling((value) => (value === 'annual' ? 'monthly' : 'annual'))}
          className={`relative h-7 w-12 rounded-full transition ${billing === 'annual' ? 'bg-[#7BAE8A]' : 'bg-[#D8CEC2]'}`}
          aria-label="Toggle billing period"
        >
          <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition ${billing === 'annual' ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
        <span className={`text-sm font-semibold ${billing === 'annual' ? 'text-[#1A2E22]' : 'text-[#5C6D5F]'}`}>
          Annual <span className="ml-1 rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs text-[#2D6A4F]">Save 20%</span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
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
              className={`relative flex min-h-[520px] flex-col rounded-lg border bg-white p-6 shadow-[0_16px_35px_rgba(26,46,34,0.07)] ${
                plan.highlighted ? 'border-[#7BAE8A] ring-2 ring-[#7BAE8A]/20' : 'border-[#E8E0D8]'
              }`}
            >
              {plan.badge ? (
                <span className="absolute right-4 top-4 rounded-full bg-[#7BAE8A] px-3 py-1 text-xs font-bold text-white">{plan.badge}</span>
              ) : null}
              <div className="flex-1">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
                  {plan.name}
                </h2>
                <p className="mt-2 min-h-10 text-sm leading-5 text-[#5C6D5F]">{plan.tagline}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  {price === 0 ? (
                    <span className="text-3xl font-bold text-[#1A2E22]">Free</span>
                  ) : (
                    <>
                      <span className="text-3xl font-bold text-[#1A2E22]">${price}</span>
                      <span className="text-sm text-[#5C6D5F]">/mo</span>
                    </>
                  )}
                </div>
                {billing === 'annual' && plan.annual_total > 0 ? <p className="mt-1 text-xs text-[#5C6D5F]">${plan.annual_total}/year</p> : null}
                <ul className="mt-6 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2 text-sm leading-5 text-[#5C6D5F]">
                      <span className="mt-0.5 font-bold text-[#4A7A5C]">+</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={href}
                className={`mt-7 inline-flex h-11 items-center justify-center rounded-full px-4 text-sm font-bold transition ${
                  plan.highlighted ? 'bg-[#7BAE8A] text-white hover:bg-[#6A9D79]' : 'border border-[#E8E0D8] text-[#1A2E22] hover:border-[#7BAE8A] hover:bg-[#F6FBF7]'
                }`}
              >
                {plan.key === 'essential' ? 'Start free' : 'Start free trial'}
              </Link>
            </article>
          );
        })}
      </div>

      <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 text-[#5C6D5F]">
        Add-ons are available on paid plans: extra profiles, storage packs, AI boost packs, and one-time care report exports.
      </p>
    </div>
  );
}
