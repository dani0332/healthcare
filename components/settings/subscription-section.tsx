'use client'

import Link from 'next/link'

type PlanKey = 'essential' | 'solo' | 'duo' | 'family'

type Plan = {
  key: PlanKey
  name: string
  monthlyPrice: number
  annualPrice: number
  description: string
  color: string
}

const PLANS: Plan[] = [
  {
    key: 'essential',
    name: 'Essential',
    monthlyPrice: 0,
    annualPrice: 0,
    description: '1 profile · 3 medications · Basic QR card',
    color: '#5C6D5F',
  },
  {
    key: 'solo',
    name: 'Solo',
    monthlyPrice: 9.99,
    annualPrice: 7.99,
    description: '1 profile · Unlimited meds · AI (50 msg/mo)',
    color: '#1A5FA0',
  },
  {
    key: 'duo',
    name: 'Duo',
    monthlyPrice: 16.99,
    annualPrice: 11.99,
    description: '2 profiles · Shared calendar · AI (100 msg/mo)',
    color: '#7BAE8A',
  },
  {
    key: 'family',
    name: 'Family',
    monthlyPrice: 29.99,
    annualPrice: 19.99,
    description: 'Up to 6 profiles · Audit logs · AI (200 msg/mo)',
    color: '#C47A3A',
  },
]

type Props = {
  currentPlan: PlanKey
  billingPeriod: 'monthly' | 'annual' | null
  nextBillingDate: string | null
  trialEndsAt: string | null
}

export function SubscriptionSection({
  currentPlan,
  billingPeriod,
  nextBillingDate,
  trialEndsAt,
}: Props) {
  const plan = PLANS.find((p) => p.key === currentPlan) ?? PLANS[0]
  const isFreePlan = currentPlan === 'essential'
  const isTrial = !!trialEndsAt

  return (
    <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
      <h2 className="font-display text-lg text-[#1A2E22]">Subscription</h2>
      <p className="mt-1 text-sm text-[#5C6D5F]">
        Manage your KinCare plan and billing.
      </p>

      {/* Current plan card */}
      <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#F9F6F2] p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                style={{ backgroundColor: plan.color }}
              >
                {plan.name}
              </span>
              {isTrial && (
                <span className="rounded-full bg-[#FDF3EC] px-2 py-0.5 text-xs font-medium text-[#C47A3A]">
                  Free trial
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-[#5C6D5F]">{plan.description}</p>
            {!isFreePlan && billingPeriod && (
              <p className="mt-1 text-sm font-medium text-[#1A2E22]">
                ${billingPeriod === 'annual' ? plan.annualPrice : plan.monthlyPrice}/mo
                <span className="ml-1 text-xs font-normal text-[#5C6D5F]">
                  billed {billingPeriod}
                </span>
              </p>
            )}
            {isFreePlan && (
              <p className="mt-1 text-sm text-[#5C6D5F]">
                Free forever
              </p>
            )}
          </div>
        </div>

        {/* Billing info */}
        {nextBillingDate && !isTrial && (
          <p className="mt-3 text-xs text-[#5C6D5F]">
            Next billing date: {nextBillingDate}
          </p>
        )}
        {isTrial && trialEndsAt && (
          <p className="mt-3 text-xs font-medium text-[#C47A3A]">
            Trial ends {trialEndsAt} — choose a plan to continue
          </p>
        )}
      </div>

      {/* Plan actions */}
      <div className="mt-4 flex flex-wrap gap-3">
        {isFreePlan ? (
          <Link
            href="/pricing"
            className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#4A7A5C]"
          >
            Upgrade plan
          </Link>
        ) : (
          <>
            <Link
              href="/pricing"
              className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#4A7A5C]"
            >
              Change plan
            </Link>
            <button
              type="button"
              onClick={() => {
                window.location.href = 'mailto:support@getkincare.com?subject=Cancel subscription'
              }}
              className="rounded-full border border-[#E8E0D8] px-4 py-2 text-sm font-medium text-[#5C6D5F] transition-colors hover:border-[#A32D2D] hover:text-[#A32D2D]"
            >
              Cancel plan
            </button>
          </>
        )}
      </div>

      {/* Stripe pending notice */}
      <p className="mt-4 text-xs text-[#5C6D5F]">
        Billing is managed securely via Stripe. To update payment details or view invoices, contact{' '}
        <a
          href="mailto:support@getkincare.com"
          className="text-[#7BAE8A] underline underline-offset-2"
        >
          support@getkincare.com
        </a>
      </p>
    </section>
  )
}
