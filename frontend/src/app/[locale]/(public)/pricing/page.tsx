import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { LandingNav } from '@/components/landing/landing-nav';
import { PricingCards } from '@/components/subscription/pricing-cards';
import { ManagedContent } from '@/components/shared/managed-content';
import { LandingFooter } from '@/components/landing/landing-footer';

export const metadata: Metadata = {
  title: 'Pricing - Welluna',
  description: 'Compare Welluna plans for profiles, Care Circle members, medications, appointments, documents, and family care coordination.',
};

const faqs = [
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
  ['Care profiles', '1', '2', 'Up to 6'],
  ['Care circle members', '5', '10', 'Unlimited'],
  ['Role-based access controls', 'Included', 'Included', 'Included'],
  ['Medications tracked', 'Unlimited', 'Unlimited', 'Unlimited'],
  ['Vitals history', 'Full', 'Full', 'Full'],
  ['Shared appointment calendar', '—', 'Included', 'Included'],
  ['Tasks and care reminders', '—', 'Included', 'Included'],
  ['Contacts management', '—', 'Included', 'Included'],
  ['Analytics and trends', '—', '—', 'Advanced'],
  ['Printable care reports', '—', '—', 'Included'],
  ['Storage', '2GB', '5GB', '10GB'],
  ['LunaTag™', 'Full', 'Full', 'Full'],
  ['Audit logs', 'No', 'No', 'Yes'],
  ['Priority support and early access', '—', '—', 'Included'],
];

export default async function PricingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-white">
      <LandingNav />
      <main className="font-body">
        <section className="bg-[linear-gradient(to_bottom,#E1F0E4_0%,#E1F0E4_12%,#F7FBF8_30%,#FFFFFF_53%)]">
          <div className="mx-auto w-full max-w-[1280px] px-4 pt-28 sm:px-5 sm:pt-36 lg:px-6 lg:pt-[170px]">
          <p className="font-display text-center text-[12px] font-semibold uppercase tracking-[1.12px] text-[#108135]"><span className="mr-2 text-[16px] leading-none">•</span>Simple, honest pricing</p>
          <h1 className="mx-auto mt-5 max-w-[1200px] text-center text-[40px] font-semibold leading-[1.05] tracking-[-1.8px] text-[#1E2E28] sm:text-[56px] lg:text-[72px]">
            Simple Pricing For Every Family
          </h1>
          <p className="mx-auto mt-6 max-w-[1080px] text-center text-[16px] leading-[1.4] tracking-[-0.32px] text-[#1E2E28] sm:text-[18px] lg:text-[20px]">
            Start free. Upgrade when care gets more complex. No contracts, no ads, and no surprises.
          </p>
          <PricingCards />
          <div className="mx-auto mt-10 w-full max-w-3xl">
            <ManagedContent slug="marketing.pricing_note" fallback={null} />
          </div>
          </div>
        </section>

        <section className="relative z-10 mx-auto w-full max-w-[1280px] px-4 py-20 sm:px-5 sm:py-24 lg:px-6 lg:py-[132px]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Features</p>
          <h2 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] sm:text-[44px]">
            Full Feature Comparison
          </h2>
          <div className="mt-10 overflow-x-auto rounded-[14px] border border-[#E1EAE4] bg-white">
            <table className="w-full min-w-[680px] border-collapse">
              <thead className="bg-[#EBF4EE]">
                <tr>
                  {['Feature', 'Solo', 'Duo', 'Family'].map((heading) => (
                    <th key={heading} className="border-b border-[#E1EAE4] px-4 py-5 text-left text-[12px] font-semibold text-[#1E2E28] sm:px-8">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row[0]} className="border-b border-[#E1EAE4] last:border-b-0">
                    {row.map((cell, index) => (
                      <td key={`${row[0]}-${index}`} className={`px-4 py-5 text-[13px] sm:px-8 ${index === 0 ? 'font-medium text-[#1E2E28]' : 'text-[#778E88]'}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="relative z-10 bg-[#F0F7F2] py-20 sm:py-24 lg:py-[120px]">
          <div className="mx-auto grid w-full max-w-[1280px] gap-4 px-4 sm:grid-cols-2 sm:px-5 lg:grid-cols-3 lg:px-6">
            {faqs.map((faq) => (
              <article key={faq.q} className="min-h-[160px] rounded-[14px] border border-[#DCEBE0] bg-[#EAF3ED] p-6 shadow-[0_5px_18px_rgba(30,46,40,0.025)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#9BC9A8] hover:bg-[#F5FBF6] hover:shadow-[0_14px_30px_rgba(30,90,50,0.12)]">
                <h2 className="text-[22px] font-medium leading-[1.25] tracking-[-0.36px] text-[#1E2E28]">{faq.q}</h2>
                <p className="mt-4 text-[14px] leading-[1.4] text-[#5C6D5F]">{faq.a}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="relative isolate overflow-hidden bg-[#108135] py-24 sm:py-28 lg:py-[130px]">
          <Image src="/images/cta-background-mark.png?v=2" alt="" width={640} height={420} priority unoptimized className="pointer-events-none absolute left-1/2 top-1/2 z-0 w-[280px] -translate-x-1/2 -translate-y-1/2 opacity-100 sm:w-[420px]" />
          <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 text-center sm:px-5 lg:px-6">
            <h2 className="text-[30px] font-semibold tracking-[-0.8px] text-white sm:text-[40px]">
              Start Protecting Your Family Today
            </h2>
            <p className="mt-4 text-base leading-7 text-white/80">Keep medications, appointments, documents, and emergency details in one calm place.</p>
            <Link href="/signup" className="mt-8 inline-flex h-12 items-center justify-center rounded-[4px] bg-white px-7 text-[14px] font-semibold text-[#1A2E22] shadow-sm hover:bg-[#F5F8F6]">
              Start Free
            </Link>
          </div>
        </section>
        <LandingFooter />
      </main>
    </div>
  );
}
