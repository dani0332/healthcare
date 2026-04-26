"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type BillingPeriod = "monthly" | "annual";

type FeatureItem = {
  label: string;
  included: boolean;
};

type PlanCard = {
  key: "free" | "premium" | "family";
  badge: string;
  name: string;
  description: string;
  monthlyPrice: string;
  annualMonthlyPrice: string;
  annualBillingLine: string;
  annualSavings?: string;
  cta: string;
  ctaStyle: string;
  highlighted?: boolean;
  includedLabel: string;
  features: FeatureItem[];
  showExcluded?: boolean;
};

const plans: PlanCard[] = [
  {
    key: "free",
    badge: "Free forever",
    name: "Free",
    description: "A calm starting point for solo caregivers.",
    monthlyPrice: "$0",
    annualMonthlyPrice: "$0",
    annualBillingLine: "Billed as $0/year",
    cta: "Get started free",
    ctaStyle:
      "border-2 border-[#7BAE8A] bg-white text-[#45785A] hover:bg-[#EBF4EE]",
    includedLabel: "What's included",
    showExcluded: true,
    features: [
      { label: "1 elder profile", included: true },
      { label: "Up to 5 medications", included: true },
      { label: "QR emergency card", included: true },
      { label: "Care circle (2 members)", included: true },
      { label: "Appointments calendar", included: true },
      { label: "500 MB document vault", included: true },
      { label: "AI Ask (5 messages/month)", included: true },
      { label: "Health vitals tracking", included: false },
      { label: "Printable health report", included: false },
    ],
  },
  {
    key: "premium",
    badge: "Most popular",
    name: "Premium",
    description: "For families coordinating day-to-day care together.",
    monthlyPrice: "$9.99",
    annualMonthlyPrice: "$7.08",
    annualBillingLine: "Billed as $84.99/year - save $34.89",
    annualSavings: "Save $34.89/year",
    cta: "Start free 14-day trial",
    ctaStyle: "bg-[#7BAE8A] text-white hover:bg-[#6a9e7a]",
    highlighted: true,
    includedLabel: "Everything in Free, plus",
    features: [
      { label: "2 elder profiles", included: true },
      { label: "Unlimited medications", included: true },
      { label: "Care circle (10 members)", included: true },
      { label: "AI Ask (50 messages/month)", included: true },
      { label: "Health vitals & BP tracking", included: true },
      { label: "Drug interaction checker", included: true },
      { label: "Printable health report", included: true },
      { label: "Medication import tool", included: true },
      { label: "Daily check-in & symptoms", included: true },
      { label: "Bill tracker with alerts", included: true },
      { label: "10 GB document vault", included: true },
      { label: "Apple & Google Wallet QR card", included: true },
    ],
  },
  {
    key: "family",
    badge: "For families",
    name: "Family",
    description: "For larger care teams and multiple loved ones.",
    monthlyPrice: "$14.99",
    annualMonthlyPrice: "$10.42",
    annualBillingLine: "Billed as $124.99/year - save $54.89",
    annualSavings: "Save $54.89/year",
    cta: "Start free 14-day trial",
    ctaStyle: "bg-[#1A2E22] text-white hover:bg-[#274536]",
    includedLabel: "Everything in Premium, plus",
    features: [
      { label: "4 elder profiles", included: true },
      { label: "AI Ask (100 messages/month)", included: true },
      { label: "25 GB document vault", included: true },
      { label: "Priority support", included: true },
      { label: "Early access to new features", included: true },
      { label: "1 free month per referral", included: true },
    ],
  },
];

function FeatureIcon({ included }: { included: boolean }) {
  return included ? (
    <span
      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A] text-white"
      aria-hidden
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
        <path
          d="M20 6L9 17l-5-5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  ) : (
    <span
      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E5E2DE] text-[#9A9A95]"
      aria-hidden
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
        <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function PricingCards() {
  const [billing, setBilling] = useState<BillingPeriod>("monthly");

  const displayPlans = useMemo(
    () =>
      plans.map((plan) => ({
        ...plan,
        displayPrice: billing === "monthly" ? plan.monthlyPrice : plan.annualMonthlyPrice,
      })),
    [billing],
  );

  return (
    <section className="mt-10">
      <div className="flex justify-center">
        <div className="inline-flex rounded-full border border-[#E8E0D8] bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-all ${
              billing === "monthly"
                ? "bg-[#1A2E22] text-white"
                : "text-[#5C6D5F] hover:bg-[#F3EEE8]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling("annual")}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-all ${
              billing === "annual"
                ? "bg-[#1A2E22] text-white"
                : "text-[#5C6D5F] hover:bg-[#F3EEE8]"
            }`}
          >
            Annual (Save 29%)
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {displayPlans.map((plan) => (
          <article
            key={plan.key}
            className={`rounded-2xl bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 ${
              plan.highlighted ? "border-2 border-[#7BAE8A]" : "border border-[#E8E0D8]"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  plan.highlighted
                    ? "bg-[#EBF4EE] text-[#2d5c3d]"
                    : "bg-[#F3EEE8] text-[#5C6D5F]"
                }`}
              >
                {plan.badge}
              </span>
              {plan.annualSavings && billing === "annual" ? (
                <span className="text-xs font-semibold text-[#45785A]">{plan.annualSavings}</span>
              ) : null}
            </div>

            <h3 className="font-display mt-4 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">{plan.name}</h3>
            <p className="mt-2 min-h-[44px] text-sm leading-relaxed text-[#5C6D5F]">{plan.description}</p>

            <div className="mt-5 min-h-[76px] transition-all duration-300">
              <p className="font-display text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                {plan.displayPrice}
                <span className="ml-1 text-base font-normal tracking-normal text-[#5C6D5F]">/month</span>
              </p>
              {billing === "annual" ? (
                <p className="mt-1 text-xs font-medium text-[#5C6D5F]">{plan.annualBillingLine}</p>
              ) : null}
            </div>

            {/* TODO: link to Stripe checkout when payments are implemented */}
            <Link
              href="/signup"
              className={`mt-6 inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold transition-all duration-200 ${plan.ctaStyle}`}
            >
              {plan.cta}
            </Link>

            <div className="my-6 h-px w-full bg-[#E8E0D8]" />

            <p className="text-sm font-semibold text-[#1A2E22]">{plan.includedLabel}</p>
            <ul className="mt-4 space-y-2.5">
              {plan.features
                .filter((feature) => plan.showExcluded || feature.included)
                .map((feature) => (
                  <li key={feature.label} className="flex items-start gap-2.5 text-sm text-[#34473A]">
                    <FeatureIcon included={feature.included} />
                    <span>{feature.label}</span>
                  </li>
                ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
