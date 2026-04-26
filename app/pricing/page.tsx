import type { Metadata } from "next";
import Link from "next/link";
import { DM_Sans, Lora } from "next/font/google";
import { LandingNav } from "@/components/landing/landing-nav";
import { PricingCards } from "@/components/pricing/pricing-cards";

export const metadata: Metadata = {
  title: "Pricing — KinCare",
  description:
    "Simple, honest pricing for eldercare coordination. Free forever plan available. HIPAA-compliant.",
};

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-lora",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

type ComparisonRow = {
  feature: string;
  free: string;
  premium: string;
  family: string;
};

type ComparisonSection = {
  title: string;
  rows: ComparisonRow[];
};

const comparison: ComparisonSection[] = [
  {
    title: "Care profiles",
    rows: [
      { feature: "Elder profiles", free: "1", premium: "2", family: "4" },
      { feature: "Care circle members", free: "2 max", premium: "10 max", family: "10 max" },
    ],
  },
  {
    title: "Medications",
    rows: [
      { feature: "Medication limit", free: "Up to 5", premium: "Unlimited", family: "Unlimited" },
      { feature: "Medication dose tracking", free: "No", premium: "Yes", family: "Yes" },
      { feature: "Medication import (CSV)", free: "No", premium: "Yes", family: "Yes" },
      { feature: "Drug interaction checker", free: "No", premium: "Yes", family: "Yes" },
    ],
  },
  {
    title: "Care coordination",
    rows: [
      { feature: "Appointments calendar", free: "Yes", premium: "Yes", family: "Yes" },
      { feature: "Notes feed", free: "Yes", premium: "Yes", family: "Yes" },
      { feature: "Bill tracker", free: "Basic", premium: "With alerts", family: "With alerts" },
      { feature: "AI Ask", free: "5 / month", premium: "50 / month", family: "100 / month" },
    ],
  },
  {
    title: "Health tracking",
    rows: [
      { feature: "Health vitals (BP + blood sugar)", free: "No", premium: "Yes", family: "Yes" },
      { feature: "Daily check-in", free: "No", premium: "Yes", family: "Yes" },
      { feature: "Symptom journal", free: "No", premium: "Yes", family: "Yes" },
    ],
  },
  {
    title: "Documents & reports",
    rows: [
      { feature: "Document vault", free: "500 MB", premium: "10 GB", family: "25 GB" },
      { feature: "Printable health report", free: "No", premium: "Yes", family: "Yes" },
      { feature: "Emergency QR card", free: "Yes", premium: "Wallet enabled", family: "Wallet enabled" },
    ],
  },
  {
    title: "Support",
    rows: [
      { feature: "Priority support", free: "No", premium: "No", family: "Yes" },
      { feature: "Early access to features", free: "No", premium: "No", family: "Yes" },
      { feature: "Referral reward", free: "No", premium: "No", family: "1 free month" },
    ],
  },
];

function BoolCell({ value }: { value: string }) {
  if (value === "Yes") {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-semibold text-[#2d5c3d]">
        ✓
      </span>
    );
  }
  if (value === "No") {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-[#ECE9E4] px-2 py-0.5 text-xs font-semibold text-[#8A8A85]">
        ✕
      </span>
    );
  }
  return <span>{value}</span>;
}

export default function PricingPage() {
  return (
    <div className={`min-h-screen bg-[#F3EEE8] ${lora.variable} ${dmSans.variable}`}>
      <LandingNav />

      <main>
        <section className="mx-auto max-w-[1000px] px-5 pb-14 pt-12 sm:px-6">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
            Simple, honest pricing
          </p>
          <h1 className="font-display mx-auto mt-4 max-w-3xl text-center text-[38px] font-medium leading-[1.08] tracking-[-0.02em] text-[#1A2E22] sm:text-[56px]">
            Care, coordinated.
            <br />
            Family, connected.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-center text-[18px] leading-[1.75] text-[#5C6D5F]">
            Start free. Upgrade when you need more. Cancel any time.
          </p>

          <PricingCards />
        </section>

        <section className="mx-auto max-w-[1000px] px-5 py-12 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: "HIPAA compliant",
                body: "End-to-end encrypted. Your family's health data is protected.",
              },
              {
                title: "Cancel any time",
                body: "No contracts. No hidden fees. Cancel in one click.",
              },
              {
                title: "No ads. Ever.",
                body: "We never sell your data or show ads. Your trust is our business.",
              },
            ].map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5"
              >
                <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
                  {item.title}
                </h2>
                <p className="mt-3 text-[16px] leading-[1.75] text-[#5C6D5F]">{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1000px] px-5 py-12 sm:px-6">
          <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            Full feature comparison
          </h2>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E8E0D8] bg-white">
            <table className="w-full min-w-[600px] border-collapse">
              <colgroup>
                <col style={{ width: "40%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "20%" }} />
              </colgroup>
              <thead className="bg-[#EBF4EE]">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-[#1A2E22]">Feature</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-[#1A2E22]">Free</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-[#1A2E22]">Premium</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-[#1A2E22]">Family</th>
                </tr>
              </thead>
              <tbody>
                {comparison.flatMap((section) => [
                  <tr key={`${section.title}-section`} className="border-t border-[#E8E0D8] bg-[#FAFAF9]">
                    <td className="px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#45785A]" colSpan={4}>
                      {section.title}
                    </td>
                  </tr>,
                  ...section.rows.map((row) => (
                    <tr key={`${section.title}-${row.feature}`} className="border-t border-[#F1ECE6]">
                      <td className="px-4 py-3 text-sm font-medium text-[#1A2E22]">{row.feature}</td>
                      <td className="px-4 py-3 text-center text-sm text-[#34473A]">
                        <BoolCell value={row.free} />
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-[#34473A]">
                        <BoolCell value={row.premium} />
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-[#34473A]">
                        <BoolCell value={row.family} />
                      </td>
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto max-w-[1000px] px-5 py-12 sm:px-6">
          <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            Frequently asked questions
          </h2>
          <div className="mt-6 grid gap-4">
            {[
              {
                q: "Is KinCare really free?",
                a: "Yes — the Free plan is free forever with no credit card required. We believe every family deserves basic care coordination tools. Premium features are available for families who need more.",
              },
              {
                q: "Can I switch plans any time?",
                a: "Absolutely. Upgrade or downgrade at any time. If you downgrade, your data is preserved — you just lose access to premium features until you upgrade again.",
              },
              {
                q: "What happens to my data if I cancel?",
                a: "Your data remains yours. You can export everything before canceling. We retain data for 30 days after cancellation in case you change your mind, then permanently delete it.",
              },
              {
                q: "Is KinCare HIPAA compliant?",
                a: "KinCare is built with HIPAA compliance in mind. We use AES-256 encryption at rest and TLS in transit to protect your family's health data. Our full HIPAA certification and Business Associate Agreement process is currently in progress — we will update this page when complete.",
              },
              {
                q: "Do you offer discounts for caregiving organizations?",
                a: "Yes — we offer special pricing for home care agencies, senior centers, and employer benefit programs. Contact us at hello@kincare.app to learn more.",
              },
            ].map((faq) => (
              <article
                key={faq.q}
                className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5"
              >
                <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">{faq.q}</h3>
                <p className="mt-2 text-[16px] leading-[1.75] text-[#5C6D5F]">{faq.a}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-[#1A2E22] py-16">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <h2 className="font-display text-[32px] font-medium leading-tight tracking-[-0.02em] text-white sm:text-[42px]">
              Your family deserves a better
              <br />
              way to care.
            </h2>
            <p className="mt-4 text-[17px] leading-[1.75] text-white/85">
              Free for families. Always. HIPAA-compliant. No credit card needed.
            </p>
            <Link
              href="/signup"
              className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-8 py-3 text-sm font-semibold text-[#1A2E22] transition-all duration-200 hover:-translate-y-0.5"
            >
              Start for free today
            </Link>
            <p className="mt-4 text-sm text-white/60">Join thousands of caregiving families</p>
          </div>
        </section>

        <footer className="border-t border-white/10 bg-[#1A2E22] py-14 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-8">
            <div>
              <p className="font-display text-2xl tracking-[-0.02em]">
                <span className="font-semibold text-[#7BAE8A]">Kin</span>
                <span className="font-normal text-white">Care</span>
              </p>
              <p className="mt-3 max-w-xs text-sm leading-[1.75] text-white/70">
                Care, coordinated. Family, connected.
              </p>
              <p className="mt-6 text-xs text-white/50">© 2026 KinCare. All rights reserved.</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Product</p>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  ["Features", "/#features"],
                  ["How it works", "/#how-it-works"],
                  ["Pricing", "/pricing"],
                  ["Security", "/#social-proof"],
                  ["Download app", "/signup"],
                ].map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-white/70 transition-all duration-200 hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Company</p>
              <ul className="mt-4 space-y-2 text-sm">
                {["About", "Blog", "Careers", "Press", "Contact"].map((label) => (
                  <li key={label}>
                    <a href="mailto:hello@kincare.app" className="text-white/70 transition-all duration-200 hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Legal</p>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  ["Privacy Policy", "/privacy"],
                  ["HIPAA Notice", "/hipaa"],
                  ["Terms of Use", "/terms"],
                  ["Business Associate Agreement", "/baa"],
                  ["Security", "/security"],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/70 transition-all duration-200 hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
