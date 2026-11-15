'use client';

import Link from 'next/link';
import { useState } from 'react';
import { getCheckoutHref, getSignupHref } from '@/lib/subscription';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';

type PricingPagePlan = {
  key: Exclude<SubscriptionPlanKey, 'essential'>;
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  annualTotal: number;
  careProfiles: string;
  circleMembers: string;
  storage: string;
};

const pricingPlans: PricingPagePlan[] = [
  {
    key: 'solo',
    name: 'Solo',
    description: 'For one person',
    monthlyPrice: 9.99,
    annualPrice: 7.99,
    annualTotal: 95.88,
    careProfiles: '1',
    circleMembers: 'Up to 5',
    storage: '2GB',
  },
  {
    key: 'duo',
    name: 'Duo',
    description: 'For two people',
    monthlyPrice: 16.99,
    annualPrice: 11.99,
    annualTotal: 143.88,
    careProfiles: '2',
    circleMembers: 'Up to 10',
    storage: '5GB shared',
  },
  {
    key: 'family',
    name: 'Family',
    description: 'For up to six people',
    monthlyPrice: 29.99,
    annualPrice: 19.99,
    annualTotal: 239.88,
    careProfiles: 'Up to 6',
    circleMembers: 'Unlimited',
    storage: '10GB shared',
  },
];

const comparisonRows = [
  { label: 'Care profiles', helper: 'People you care for', detail: (plan: PricingPagePlan) => plan.careProfiles },
  { label: 'Care Circle members', helper: 'People who help, whole account', detail: (plan: PricingPagePlan) => plan.circleMembers },
  { label: 'Storage', helper: null, detail: (plan: PricingPagePlan) => plan.storage },
];

export function PricingCards() {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const [billing, setBilling] = useState<BillingPeriod>('annual');

  return (
    <>
      <div className="mt-8 flex justify-center sm:mt-10">
        <div className="inline-flex items-center gap-3 rounded-full border border-[#BFD8C6] bg-white/85 px-4 py-2.5 shadow-[0_10px_28px_rgba(30,46,40,0.10)] backdrop-blur-sm sm:gap-4 sm:px-5">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`text-[14px] font-semibold transition ${billing === 'monthly' ? 'text-[#1E2E28]' : 'text-[#6A7E74] hover:text-[#1E2E28]'}`}
          >
            Monthly
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={billing === 'annual'}
            aria-label="Toggle billing period"
            onClick={() => setBilling((current) => (current === 'annual' ? 'monthly' : 'annual'))}
            className={`relative h-7 w-12 rounded-full shadow-inner transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#108135] focus-visible:ring-offset-2 ${billing === 'annual' ? 'bg-[#108135]' : 'bg-[#B9C8C0]'}`}
          >
            <span className={`absolute left-0 top-1 h-5 w-5 rounded-full bg-white shadow-[0_2px_7px_rgba(30,46,40,0.28)] transition-transform duration-300 ${billing === 'annual' ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`text-[14px] font-semibold transition ${billing === 'annual' ? 'text-[#1E2E28]' : 'text-[#6A7E74] hover:text-[#1E2E28]'}`}
          >
            Annual
          </button>
          <span className="rounded-full bg-[#E6F4E9] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.5px] text-[#108135]">Save 20%</span>
        </div>
      </div>

      <div className="relative z-10 mx-auto mt-8 grid w-full max-w-[1220px] gap-5 sm:mt-10 md:grid-cols-3 lg:gap-6">
        {pricingPlans.map((plan) => {
          const href = isAuthenticated ? getCheckoutHref(plan.key, billing) : getSignupHref(plan.key, billing);
          const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;

          return (
            <div key={plan.key} className="group/card relative h-full min-h-[500px]">
            <article className="relative flex h-full min-h-[500px] flex-col overflow-hidden rounded-[18px] border border-[#DCEBE0] bg-white p-6 shadow-[0_14px_35px_rgba(30,46,40,0.055)] will-change-transform transition-[transform,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:-translate-y-[6px] group-hover/card:border-[#9BC8A7] group-hover/card:shadow-[0_26px_58px_rgba(30,46,40,0.16)] motion-reduce:transform-none motion-reduce:transition-none sm:p-7 lg:p-8">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-[#108135] via-[#59A36D] to-[#9BC8A7] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-x-100 motion-reduce:transition-none" />
              <h2 className="text-[26px] font-semibold tracking-[-0.6px] text-[#1E2E28]">{plan.name}</h2>
              <p className="mt-1 text-[15px] leading-6 text-[#52665D]">{plan.description}</p>
              <p className="mt-6 flex items-baseline gap-2 text-[#1E2E28]">
                <span className="text-[44px] font-semibold leading-none tracking-[-1.7px] transition-colors duration-500 group-hover/card:text-[#246433]">${price.toFixed(2)}</span>
                <span className="text-[14px] text-[#40554C]">per month</span>
              </p>
              <p className="mt-2 min-h-5 text-left text-[13px] font-medium text-[#6A7E74]">
                {billing === 'annual' ? `$${plan.annualTotal.toFixed(2)} billed annually` : 'Billed monthly'}
              </p>

              <Link href={href} className="mt-6 inline-flex h-[50px] w-full items-center justify-center rounded-[7px] bg-[#2D753E] px-4 text-[14px] font-semibold text-white transition duration-500 hover:bg-[#246433] group-hover/card:shadow-[0_8px_20px_rgba(45,117,62,0.20)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#108135] focus-visible:ring-offset-2">
                Start 14-day free trial
              </Link>

              <div className="mt-7 flex-1 border-t border-[#E0E8E3]">
                {comparisonRows.map((row) => (
                  <div key={row.label} className="flex min-h-[67px] items-center justify-between gap-4 border-b border-[#E0E8E3] py-3.5">
                    <div className="min-w-0 text-left">
                      <p className="text-[14px] font-medium leading-5 text-[#263D33]">{row.label}</p>
                      {row.helper ? <p className="mt-0.5 text-[12px] leading-4 text-[#52665D]">{row.helper}</p> : null}
                    </div>
                    <p className="shrink-0 text-right text-[15px] font-semibold leading-5 text-[#1E2E28]">{row.detail(plan)}</p>
                  </div>
                ))}
              </div>
            </article>
            </div>
          );
        })}
      </div>
    </>
  );
}
