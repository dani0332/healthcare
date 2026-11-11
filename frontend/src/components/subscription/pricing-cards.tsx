'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FALLBACK_SUBSCRIPTION_PLANS, getCheckoutHref, getPlanPrice, maxAnnualSavingPercent, getSignupHref } from '@/lib/subscription';
import { useGetSubscriptionPlansQuery } from '@/store/api/subscriptionApi';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';

type PlanFeature = {
  label: string;
  explanation: string;
};

const PLAN_FEATURES: Record<Exclude<SubscriptionPlanKey, 'essential'>, PlanFeature[]> = {
  solo: [
    {
      label: '1 care profile',
      explanation: 'A profile holds everything for one person you care for, including yourself.',
    },
    {
      label: 'Up to 5 Care Circle members',
      explanation: 'Invite up to five family members or caregivers to see and help with this person’s care.',
    },
    {
      label: 'Role-based access controls',
      explanation: 'Choose what each person can see and do, such as view-only for a cousin and full access for a co-caregiver.',
    },
    {
      label: 'Unlimited medications with FDA autocomplete',
      explanation: 'Add as many medications as you need. As you type, Welluna suggests names from official FDA drug data, so there’s less typing and fewer mistakes.',
    },
    {
      label: 'Drug interaction checker',
      explanation: 'Flags possible adverse interactions between a person’s medications using FDA data. It’s a helpful check, not a substitute for advice from a doctor or pharmacist.',
    },
    {
      label: 'Full appointment and vitals history',
      explanation: 'See every past and upcoming appointment, plus readings like blood pressure and blood sugar over time.',
    },
    {
      label: 'Adherence tracking',
      explanation: 'See at a glance whether medications are being taken as scheduled.',
    },
    {
      label: 'Preventive care tracking',
      explanation: 'Get reminders for recommended screenings and checkups based on guidelines from groups like the USPSTF and CDC.',
    },
    {
      label: '2GB storage with PDF export',
      explanation: 'Store care documents in Welluna, and export information as a PDF to share with a doctor.',
    },
    {
      label: 'Full LunaTag™',
      explanation: 'A QR emergency card that gives first responders key health information when scanned. You’re emailed whenever it’s opened.',
    },
  ],
  duo: [
    {
      label: '2 care profiles',
      explanation: 'Manage care for two people from one account.',
    },
    {
      label: 'Up to 10 Care Circle members',
      explanation: 'Invite up to ten family members or caregivers.',
    },
    {
      label: 'Shared appointment calendar',
      explanation: 'One calendar showing everyone’s appointments, so nothing is missed or double-booked.',
    },
    {
      label: 'Role-based access controls',
      explanation: 'Choose what each person can see and do, such as view-only for a cousin and full access for a co-caregiver.',
    },
    {
      label: 'Cross-profile care coordination',
      explanation: 'See and manage the needs of both people in one place, without switching back and forth.',
    },
    {
      label: 'Tasks and care reminders',
      explanation: 'Create shared to-dos and reminders, like picking up a prescription, and see who’s handling what.',
    },
    {
      label: 'Contacts management',
      explanation: 'Keep doctors, specialists, pharmacies, and other key contacts together for each profile.',
    },
    {
      label: '5GB shared storage',
      explanation: 'Storage for documents, shared across both profiles.',
    },
    {
      label: 'LunaTag™ for both profiles',
      explanation: 'A QR emergency card for each profile that gives first responders key health information when scanned. You’re emailed whenever it’s opened.',
    },
  ],
  family: [
    {
      label: 'Up to 6 care profiles',
      explanation: 'Manage care for up to six people from one account.',
    },
    {
      label: 'Unlimited Care Circle members',
      explanation: 'Invite as many family members and caregivers as you need.',
    },
    {
      label: 'Role-based access controls',
      explanation: 'Choose what each person can see and do, such as view-only for a cousin and full access for a co-caregiver.',
    },
    {
      label: 'Advanced analytics and trends',
      explanation: 'Charts show how vitals and care activity change over time.',
    },
    {
      label: 'Printable care reports',
      explanation: 'Create a clean summary of vitals, medications, and history to bring to appointments.',
    },
    {
      label: 'Audit logs',
      explanation: 'A record of who viewed or changed information, so you always know what happened and when.',
    },
    {
      label: '10GB shared storage',
      explanation: 'More room for documents, shared across all profiles.',
    },
    {
      label: 'Priority support and early access',
      explanation: 'Get faster help from our team and first access to new features.',
    },
    {
      label: 'LunaTag™ for both profiles',
      explanation: 'A QR emergency card for each profile that gives first responders key health information when scanned. You’re emailed whenever it’s opened.',
    },
  ],
};

function getPlanFeatures(planKey: SubscriptionPlanKey, fallbackFeatures: string[]): PlanFeature[] {
  if (planKey in PLAN_FEATURES) {
    return PLAN_FEATURES[planKey as Exclude<SubscriptionPlanKey, 'essential'>];
  }

  return fallbackFeatures
    .filter((feature) => !/\bAI\b/i.test(feature))
    .map((feature) => ({
      label: feature,
      explanation: 'Included with this plan.',
    }));
}

export function PricingCards() {
  const [billing, setBilling] = useState<BillingPeriod>('annual');
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { data } = useGetSubscriptionPlansQuery();
  // Every plan here is paid. The free tier has been withdrawn, so there is no longer a
  // card on this page that leads anywhere but checkout.
  const plans = data && data.length > 0 ? data : FALLBACK_SUBSCRIPTION_PLANS;
  // Read off the plans rather than written here: the badge said a flat "Save 20%",
  // which was true of Solo alone -- Duo saves 29% and Family 33%.
  const savingLabel = `Save up to ${maxAnnualSavingPercent(plans)}%`;


  return (
    <div className="mt-16 font-body sm:mt-20">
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
          Annual <span className="ml-1 rounded-[2px] bg-[#EBF4EE] px-1.5 py-0.5 text-[10px] text-[#2D6A4F]">{savingLabel}</span>
        </span>
      </div>

      <div className="grid items-stretch gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))] md:gap-6">
        {plans.map((plan) => {
          const price = getPlanPrice(plan, billing);
          const href = isAuthenticated ? getCheckoutHref(plan.key, billing) : getSignupHref(plan.key, billing);
          const features = getPlanFeatures(plan.key, plan.features);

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
                  14-day free trial, no card needed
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
                <div className="mt-8 border-t border-[#E1EAE4] pt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[1.2px] text-[#5C6D5F]">What’s included</p>
                  <ul className="mt-3 divide-y divide-[#E8EFEA]">
                    {features.map((feature, index) => {
                      const tooltipId = `pricing-help-${plan.key}-${index}`;
                      const isTooltipOpen = activeTooltip === tooltipId;

                      return (
                        <li key={feature.label} className="flex min-w-0 items-center gap-3 py-3 first:pt-2 last:pb-2">
                          <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-[#4D9664]" viewBox="0 0 20 20" fill="none">
                            <path d="m5 10.25 3.1 3.1L15.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          <span className="min-w-0 flex-1 text-[14px] leading-[1.4] text-[#1E2E28]">{feature.label}</span>
                          <span className="group/tooltip relative shrink-0">
                            <button
                              type="button"
                              aria-label={`More information about ${feature.label}`}
                              aria-describedby={tooltipId}
                              aria-expanded={isTooltipOpen}
                              onClick={() => setActiveTooltip((current) => (current === tooltipId ? null : tooltipId))}
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[#60766A] outline-none transition-colors hover:bg-[#EAF3ED] hover:text-[#2D6A4F] focus-visible:bg-[#EAF3ED] focus-visible:text-[#2D6A4F] focus-visible:ring-2 focus-visible:ring-[#108135] focus-visible:ring-offset-1"
                            >
                              <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20" fill="none">
                                <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
                                <path d="M10 9.25v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                                <circle cx="10" cy="6.25" r=".85" fill="currentColor" />
                              </svg>
                            </button>
                            <span
                              id={tooltipId}
                              role="tooltip"
                              className={`pointer-events-none absolute right-0 top-full z-30 mt-2 w-[min(18rem,calc(100vw-3rem))] rounded-[10px] bg-[#1E2E28] px-4 py-3 text-left text-[12px] leading-[1.5] text-white shadow-[0_12px_28px_rgba(30,46,40,0.22)] transition duration-200 before:absolute before:-top-1 before:right-2 before:h-2 before:w-2 before:rotate-45 before:bg-[#1E2E28] group-hover/tooltip:pointer-events-auto group-hover/tooltip:opacity-100 group-focus-within/tooltip:pointer-events-auto group-focus-within/tooltip:opacity-100 ${isTooltipOpen ? 'pointer-events-auto opacity-100' : 'opacity-0'}`}
                            >
                              {feature.explanation}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
              <Link
                href={href}
                className={`mt-8 inline-flex h-12 w-full items-center justify-center rounded-[6px] px-4 text-[14px] font-semibold transition ${
                  plan.highlighted ? 'bg-[#108135] text-white hover:bg-[#0D6D2D]' : 'border border-[#E1EAE4] text-[#1E2E28] hover:border-[#108135] hover:bg-[#F6FBF7]'
                }`}
              >
                Start Free Trial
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
