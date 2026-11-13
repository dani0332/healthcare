'use client';

import Link from 'next/link';
import { getCheckoutHref, getSignupHref } from '@/lib/subscription';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import type { SubscriptionPlanKey } from '@/types/subscription';

type PricingPagePlan = {
  key: Exclude<SubscriptionPlanKey, 'essential'>;
  name: string;
  description: string;
  price: string;
  careProfiles: string;
  circleMembers: string;
  storage: string;
};

const pricingPlans: PricingPagePlan[] = [
  {
    key: 'solo',
    name: 'Solo',
    description: 'For one person',
    price: '7.99',
    careProfiles: '1',
    circleMembers: 'Up to 5',
    storage: '2GB',
  },
  {
    key: 'duo',
    name: 'Duo',
    description: 'For two people',
    price: '11.99',
    careProfiles: '2',
    circleMembers: 'Up to 10',
    storage: '5GB shared',
  },
  {
    key: 'family',
    name: 'Family',
    description: 'For up to six people',
    price: '19.99',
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

  return (
    <div className="relative z-10 mx-auto mt-12 grid w-full max-w-[1220px] gap-5 sm:mt-14 md:grid-cols-3 lg:gap-6">
      {pricingPlans.map((plan) => {
        const href = isAuthenticated ? getCheckoutHref(plan.key, 'monthly') : getSignupHref(plan.key, 'monthly');

        return (
          <article key={plan.key} className="flex min-h-[480px] flex-col rounded-[18px] border border-[#DCEBE0] bg-white p-6 shadow-[0_14px_35px_rgba(30,46,40,0.055)] sm:p-7 lg:p-8">
            <h2 className="text-[26px] font-semibold tracking-[-0.6px] text-[#1E2E28]">{plan.name}</h2>
            <p className="mt-1 text-[15px] leading-6 text-[#52665D]">{plan.description}</p>
            <p className="mt-6 flex items-baseline gap-2 text-[#1E2E28]">
              <span className="text-[44px] font-semibold leading-none tracking-[-1.7px]">${plan.price}</span>
              <span className="text-[14px] text-[#40554C]">per month</span>
            </p>

            <Link href={href} className="mt-7 inline-flex h-[50px] w-full items-center justify-center rounded-[7px] bg-[#2D753E] px-4 text-[14px] font-semibold text-white transition hover:bg-[#246433] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#108135] focus-visible:ring-offset-2">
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
        );
      })}
    </div>
  );
}
