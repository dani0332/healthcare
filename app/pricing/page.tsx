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

const faqs = [
  {
    q: "Is there really a free plan?",
    a: "Yes. The Essential plan is free forever with no credit card required. It covers one care profile, basic medication tracking, and the emergency QR card — enough to get started.",
  },
  {
    q: "What happens when I hit a plan limit?",
    a: "We'll let you know clearly when you're approaching a limit and make it easy to upgrade. We never cut off access to existing data — you can always read what you've entered.",
  },
  {
    q: "Can I switch plans anytime?",
    a: "Yes. Upgrade or downgrade at any time from your account settings. Upgrades take effect immediately. Downgrades take effect at the end of your billing period.",
  },
  {
    q: "What is the 14-day free trial?",
    a: "New accounts get a 14-day free trial of the Family plan — our most complete tier. No credit card required to start. At the end of the trial you choose which plan fits best.",
  },
  {
    q: "Is KinCare HIPAA compliant?",
    a: "KinCare is built with HIPAA-aligned architecture including encrypted storage, audit logging, role-based access controls, and session security. We are actively pursuing BAAs with our infrastructure partners.",
  },
  {
    q: "Can I add more profiles or storage?",
    a: "Yes. All paid plans support add-ons: extra care profiles at $4/month each, extra storage at $2/month per 10GB, and an unlimited AI boost pack for $5/month on Solo.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept all major credit and debit cards via Stripe. Annual plans can be paid by invoice — contact us at support@getkincare.com.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. Cancel anytime from your account settings with no cancellation fees. Your access continues through the end of your paid period.",
  },
];

const comparison: {
  feature: string;
  essential: string | boolean;
  solo: string | boolean;
  duo: string | boolean;
  family: string | boolean;
}[] = [
  // Profiles & Circle
  { feature: "Care profiles", essential: "1", solo: "1", duo: "2", family: "Up to 6" },
  { feature: "Care circle members", essential: "2", solo: "5", duo: "10", family: "Unlimited" },
  { feature: "Role-based access", essential: false, solo: false, duo: false, family: true },
  // Medications
  { feature: "Medications tracked", essential: "3", solo: "Unlimited", duo: "Unlimited", family: "Unlimited" },
  { feature: "FDA autocomplete", essential: false, solo: true, duo: true, family: true },
  { feature: "Drug interaction checker", essential: false, solo: true, duo: true, family: true },
  { feature: "Adherence tracking", essential: false, solo: true, duo: true, family: true },
  // Appointments & Care
  { feature: "Upcoming appointments", essential: "5", solo: "Unlimited", duo: "Unlimited", family: "Unlimited" },
  { feature: "Preventive care tracking", essential: false, solo: true, duo: true, family: true },
  { feature: "Shared appointment calendar", essential: false, solo: false, duo: true, family: true },
  { feature: "Tasks & care reminders", essential: false, solo: false, duo: true, family: true },
  // Vitals & Health
  { feature: "Vitals history", essential: "30 days", solo: "Full history", duo: "Full history", family: "Full history" },
  { feature: "Daily check-ins", essential: true, solo: true, duo: true, family: true },
  { feature: "Symptom journal", essential: true, solo: true, duo: true, family: true },
  // Documents & Storage
  { feature: "Storage", essential: "100MB", solo: "2GB", duo: "5GB", family: "10GB" },
  { feature: "Document vault", essential: true, solo: true, duo: true, family: true },
  { feature: "PDF data export", essential: false, solo: true, duo: true, family: true },
  { feature: "Printable care reports", essential: false, solo: false, duo: false, family: true },
  // Emergency & Security
  { feature: "Emergency QR card", essential: "Basic", solo: "Full", duo: "Full", family: "Full" },
  { feature: "Audit logs", essential: false, solo: false, duo: false, family: true },
  // AI
  { feature: "AI assistant", essential: false, solo: "100 msg/mo", duo: "Unlimited", family: "Unlimited" },
  // Analytics
  { feature: "Advanced analytics & trends", essential: false, solo: false, duo: false, family: true },
  { feature: "Priority support", essential: false, solo: false, duo: false, family: true },
];

function BoolCell({ value }: { value: string | boolean }) {
  if (value === true) {
    return <span className="text-[#7BAE8A]">✓</span>;
  }
  if (value === false) {
    return <span className="text-[#C8D0CC]">—</span>;
  }
  return <span className="text-xs text-[#5C6D5F]">{value}</span>;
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
            Simple pricing for every family
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-center text-[18px] leading-[1.75] text-[#5C6D5F]">
            Start free. Upgrade when you need more. No contracts, no surprises.
          </p>

          <PricingCards />
        </section>

        <section className="mx-auto max-w-[1000px] px-5 py-12 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: "HIPAA compliant",
                body: "14-day free trial on Family plan — no credit card required",
              },
              {
                title: "Flexible plans",
                body: "Cancel or change plans anytime from settings",
              },
              {
                title: "No ads. Ever.",
                body: "No ads. Your health data is never sold.",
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
                <col style={{ width: "33%" }} />
                <col style={{ width: "16.75%" }} />
                <col style={{ width: "16.75%" }} />
                <col style={{ width: "16.75%" }} />
                <col style={{ width: "16.75%" }} />
              </colgroup>
              <thead className="bg-[#EBF4EE]">
                <tr className="border-b border-[#E8E0D8]">
                  <th className="w-1/3 px-4 py-3 text-left text-sm font-medium text-[#5C6D5F]">
                    Feature
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-medium text-[#1A2E22]">Essential</th>
                  <th className="px-4 py-3 text-center text-sm font-medium text-[#1A2E22]">Solo</th>
                  <th className="px-4 py-3 text-center text-sm font-medium text-[#7BAE8A]">
                    Duo ★
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-medium text-[#1A2E22]">Family</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.feature} className="border-b border-[#E8E0D8] hover:bg-[#F9F6F2]">
                    <td className="px-4 py-3 text-sm text-[#1A2E22]">{row.feature}</td>
                    <td className="px-4 py-3 text-center">
                      <BoolCell value={row.essential} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <BoolCell value={row.solo} />
                    </td>
                    <td className="bg-[#F6FBF7] px-4 py-3 text-center">
                      <BoolCell value={row.duo} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <BoolCell value={row.family} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto max-w-[1000px] px-5 py-12 sm:px-6">
          <h2 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            Frequently asked questions
          </h2>
          <div className="mt-6 grid gap-4">
            {faqs.map((faq) => (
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
              Start protecting your family today
            </h2>
            <p className="mt-4 text-[17px] leading-[1.75] text-white/85">
              Join families who never miss a dose, an appointment, or an emergency detail.
            </p>
            <Link
              href="/signup"
              className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-8 py-3 text-sm font-semibold text-[#1A2E22] transition-all duration-200 hover:-translate-y-0.5"
            >
              Start free — no credit card required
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
