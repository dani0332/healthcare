'use client'

import { useState } from 'react'

type BillingPeriod = 'monthly' | 'annual'

type Plan = {
  key: 'essential' | 'solo' | 'duo' | 'family'
  name: string
  tagline: string
  monthlyPrice: number | null
  annualPrice: number | null
  annualTotal: number | null
  cta: string
  ctaHref: string
  highlighted: boolean
  badge?: string
  anchor?: string
  features: string[]
}

const plans: Plan[] = [
  {
    key: 'essential',
    name: 'Essential',
    tagline: 'For individuals getting started',
    monthlyPrice: 0,
    annualPrice: 0,
    annualTotal: 0,
    cta: 'Start free',
    ctaHref: '/signup',
    highlighted: false,
    features: [
      '1 care profile',
      '2 care circle members',
      'Up to 3 medications',
      '5 upcoming appointments',
      '30-day vitals history',
      '100MB storage',
      'Basic emergency QR card',
      'Daily check-ins & symptom journal',
    ],
  },
  {
    key: 'solo',
    name: 'Solo',
    tagline: 'Less than a monthly prescription copay',
    monthlyPrice: 9.99,
    annualPrice: 7.99,
    annualTotal: 95.88,
    cta: 'Start free trial',
    ctaHref: '/signup?plan=solo',
    highlighted: false,
    features: [
      '1 care profile',
      'Up to 5 care circle members',
      'Unlimited medications + FDA autocomplete',
      'Drug interaction checker',
      'Full appointment & vitals history',
      'Adherence tracking',
      'Preventive care tracking',
      '2GB storage + PDF export',
      'Full emergency QR card',
      'AI assistant (50 msg/month)',
    ],
  },
  {
    key: 'duo',
    name: 'Duo',
    tagline: 'Per family, not per person',
    monthlyPrice: 16.99,
    annualPrice: 11.99,
    annualTotal: 143.88,
    cta: 'Start free trial',
    ctaHref: '/signup?plan=duo',
    highlighted: true,
    badge: 'Most popular',
    features: [
      '2 care profiles',
      'Up to 10 care circle members',
      'Shared appointment calendar',
      'Cross-profile care coordination',
      'Tasks & care reminders',
      'Contacts management',
      '5GB shared storage',
      'Emergency QR for both profiles',
      'AI assistant (100 msg/month)',
    ],
  },
  {
    key: 'family',
    name: 'Family',
    tagline: 'Less than one hour of care coordination',
    monthlyPrice: 29.99,
    annualPrice: 19.99,
    annualTotal: 239.88,
    cta: 'Start free trial',
    ctaHref: '/signup?plan=family',
    highlighted: false,
    features: [
      'Up to 6 care profiles',
      'Unlimited care circle members',
      'Role-based access controls',
      'Advanced analytics & trends',
      'Printable care reports',
      'Audit logs',
      '10GB shared storage',
      'AI assistant (200 msg/month)',
      'Priority support + early access',
    ],
  },
]

export function PricingCards() {
  const [billing, setBilling] = useState<BillingPeriod>('annual')

  return (
    <div>
      {/* Billing toggle */}
      <div className="mb-10 flex items-center justify-center gap-3">
        <span
          className={`text-sm font-medium ${
            billing === 'monthly' ? 'text-[#1A2E22]' : 'text-[#5C6D5F]'
          }`}
        >
          Monthly
        </span>
        <button
          type="button"
          onClick={() => setBilling(billing === 'annual' ? 'monthly' : 'annual')}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            billing === 'annual' ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              billing === 'annual' ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
        <span
          className={`text-sm font-medium ${
            billing === 'annual' ? 'text-[#1A2E22]' : 'text-[#5C6D5F]'
          }`}
        >
          Annual
          <span className="ml-1.5 rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">
            Save 20%
          </span>
        </span>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice

          return (
            <div
              key={plan.key}
              className={`relative flex flex-col rounded-2xl border p-6 ${
                plan.highlighted
                  ? 'border-[#7BAE8A] bg-white shadow-lg ring-1 ring-[#7BAE8A]/20'
                  : 'border-[#E8E0D8] bg-white'
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="rounded-full bg-[#7BAE8A] px-3 py-1 text-xs font-semibold text-white">
                    {plan.badge}
                  </span>
                </div>
              )}

              <div className="flex-1">
                <h3 className="font-display text-lg text-[#1A2E22]">{plan.name}</h3>
                <p className="mt-1 min-h-[2.5rem] text-xs text-[#5C6D5F]">{plan.tagline}</p>

                <div className="mt-4 flex items-baseline gap-1">
                  {price === 0 ? (
                    <span className="text-3xl font-bold text-[#1A2E22]">Free</span>
                  ) : (
                    <>
                      <span className="text-3xl font-bold text-[#1A2E22]">${price}</span>
                      <span className="text-sm text-[#5C6D5F]">/mo</span>
                    </>
                  )}
                </div>

                {billing === 'annual' && plan.annualTotal && plan.annualTotal > 0 && (
                  <p className="mt-0.5 text-xs text-[#5C6D5F]">${plan.annualTotal}/year</p>
                )}

                <ul className="mt-6 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span className="mt-0.5 text-sm text-[#7BAE8A]">✓</span>
                      <span className="text-sm text-[#5C6D5F]">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={plan.ctaHref}
                className={`mt-8 block w-full rounded-full py-2.5 text-center text-sm font-semibold transition-colors ${
                  plan.highlighted
                    ? 'bg-[#7BAE8A] text-white hover:bg-[#4A7A5C]'
                    : 'border border-[#E8E0D8] text-[#1A2E22] hover:border-[#7BAE8A] hover:bg-[#F3EEE8]'
                }`}
              >
                {plan.cta}
              </a>
            </div>
          )
        })}
      </div>

      {/* Add-ons note */}
      <p className="mt-8 text-center text-sm text-[#5C6D5F]">
        Add-ons available on all paid plans: extra profiles ($4/mo), extra storage ($2/mo per 10GB), AI boost pack
        ($5/mo), one-time care report PDF ($9.99).
      </p>
    </div>
  )
}
