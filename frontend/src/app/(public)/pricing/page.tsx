import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { LandingNav } from '@/components/landing/landing-nav';
import { PricingCards } from '@/components/subscription/pricing-cards';
import { LandingFooter } from '@/components/landing/landing-footer';

export const metadata: Metadata = {
  title: 'Pricing - Welluna',
  description: 'Simple pricing for family care coordination with a free Essential plan and paid tiers for larger care teams.',
};

const faqs = [
  {
    q: 'Is there really a free plan?',
    a: 'Yes. Essential is free forever and covers one care profile, starter medication tracking, and a basic LunaTag™.',
  },
  {
    q: 'Can I switch plans anytime?',
    a: 'Yes. Upgrades take effect immediately. Downgrades and cancellations preserve access to existing data.',
  },
  {
    q: 'What is the 14-day free trial?',
    a: 'Paid plans start with a 14-day trial so families can try the workflow before committing.',
  },
  {
    q: 'How is billing handled?',
    a: 'Billing is designed for Stripe. Until checkout is fully connected, support can help with payment details and invoices.',
  },
];

const comparison = [
  ['Care profiles', '1', '1', '2', 'Up to 6'],
  ['Care circle members', '2', '5', '10', 'Unlimited'],
  ['Medications tracked', '3', 'Unlimited', 'Unlimited', 'Unlimited'],
  ['Vitals history', '30 days', 'Full', 'Full', 'Full'],
  ['Storage', '100MB', '2GB', '5GB', '10GB'],
  ['LunaTag™', 'Basic', 'Full', 'Full', 'Full'],
  ['Audit logs', 'No', 'No', 'No', 'Yes'],
];

export default function PricingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-white">
      <LandingNav />
      <div className="pointer-events-none absolute -right-[150px] top-[2551px] z-0 h-[300px] w-[300px]" aria-hidden><img src="https://www.figma.com/api/mcp/asset/d3d73be2-8d2e-480a-b7fc-63b2fa0d4eb8.svg" alt="" className="absolute inset-[-800px] h-[1900px] w-[1900px] max-w-none" /></div>
      <div className="pointer-events-none absolute -left-[150px] top-[2993px] z-0 h-[300px] w-[300px]" aria-hidden><img src="https://www.figma.com/api/mcp/asset/d3d73be2-8d2e-480a-b7fc-63b2fa0d4eb8.svg" alt="" className="absolute inset-[-800px] h-[1900px] w-[1900px] max-w-none" /></div>
      <main className="font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
        <section className="bg-[linear-gradient(to_bottom,#E1F0E4_0px,#E1F0E4_120px,#F7FBF8_360px,#FFFFFF_594px)]">
          <div className="mx-auto w-full max-w-[1280px] px-4 pb-14 pt-28 sm:px-5 sm:pt-36 lg:px-6 lg:pt-[188px]">
          <p className="font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif] text-center text-[14px] font-medium uppercase tracking-[1.12px] text-[#108135]">Simple, honest pricing</p>
          <h1 className="mx-auto mt-5 max-w-[1080px] text-center text-[36px] font-semibold leading-[1.05] tracking-[-1.4px] text-[#1E2E28] sm:text-[52px] lg:text-[70px]">
            Simple pricing for every family
          </h1>
          <p className="mx-auto mt-6 max-w-[1080px] text-center text-[16px] leading-[1.4] tracking-[-0.32px] text-[#1E2E28] sm:text-[20px] lg:text-[24px]">
            Start free. Upgrade when care gets more complex. No contracts, no ads, and no surprises.
          </p>
          <PricingCards />
          </div>
        </section>

        <section className="relative z-10 mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-5 sm:py-20 lg:px-6">
          <p className="text-[12px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Features</p>
          <h2 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.6px] text-[#1E2E28] sm:text-[40px]">
            Full Feature Comparison
          </h2>
          <div className="mt-8 overflow-x-auto rounded-[8px] border border-[#E6EDEB] bg-white">
            <table className="w-full min-w-[720px] border-collapse">
              <thead className="bg-[#EBF4EE]">
                <tr>
                  {['Feature', 'Essential', 'Solo', 'Duo', 'Family'].map((heading) => (
                    <th key={heading} className="border-b border-[#E6EDEB] px-4 py-4 text-left text-[12px] font-semibold text-[#1E2E28] sm:px-6">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row[0]} className="border-b border-[#E6EDEB] last:border-b-0">
                    {row.map((cell, index) => (
                      <td key={`${row[0]}-${index}`} className={`px-4 py-4 text-[14px] sm:px-6 ${index === 0 ? 'font-medium text-[#1E2E28]' : 'text-[#778E88]'}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="relative z-10 mx-auto grid w-full max-w-[1280px] gap-4 px-4 py-16 sm:grid-cols-2 sm:px-5 sm:py-20 lg:grid-cols-4 lg:px-6">
          {faqs.map((faq) => (
            <article key={faq.q} className="min-h-[150px] rounded-[8px] border border-[#E1F0E4] bg-[#F7FBF8] p-6 shadow-[0_8px_20px_rgba(30,46,40,0.03)]">
              <h2 className="text-[24px] font-medium leading-[1.25] tracking-[-0.36px] text-[#1E2E28]">{faq.q}</h2>
              <p className="mt-4 text-[14px] leading-[1.4] text-[#778E88]">{faq.a}</p>
            </article>
          ))}
        </section>

        <section className="relative isolate overflow-hidden bg-[#108135] py-16 sm:py-20">
          <Image src="/images/cta-background-mark.png" alt="" width={640} height={420} priority unoptimized className="pointer-events-none absolute left-1/2 top-1/2 z-0 w-[280px] -translate-x-1/2 -translate-y-1/2 opacity-100 sm:w-[420px]" />
          <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 text-center sm:px-5 lg:px-6">
            <h2 className="text-[30px] font-semibold tracking-[-0.8px] text-white sm:text-[40px]">
              Start Protecting Your Family Today
            </h2>
            <p className="mt-4 text-base leading-7 text-white/80">Keep medications, appointments, documents, and emergency details in one calm place.</p>
            <Link href="/signup" className="mt-8 inline-flex h-12 items-center justify-center rounded-[4px] bg-white px-7 text-[14px] font-semibold text-[#1A2E22] shadow-sm hover:bg-[#F3EEE8]">
              Start Free
            </Link>
          </div>
        </section>
        <LandingFooter />
      </main>
    </div>
  );
}
