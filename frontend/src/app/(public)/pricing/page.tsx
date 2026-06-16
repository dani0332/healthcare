import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingNav } from '@/components/landing/landing-nav';
import { PricingCards } from '@/components/subscription/pricing-cards';

export const metadata: Metadata = {
  title: 'Pricing - WellunaCare',
  description: 'Simple pricing for family care coordination with a free Essential plan and paid tiers for larger care teams.',
};

const faqs = [
  {
    q: 'Is there really a free plan?',
    a: 'Yes. Essential is free forever and covers one care profile, starter medication tracking, and a basic emergency QR card.',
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
  ['Emergency QR card', 'Basic', 'Full', 'Full', 'Full'],
  ['AI assistant', 'No', '50/mo', '100/mo', '200/mo'],
  ['Audit logs', 'No', 'No', 'No', 'Yes'],
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#F3EEE8]">
      <LandingNav />
      <main>
        <section className="mx-auto max-w-6xl px-5 pb-14 pt-12 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-[#4A7A5C]">Simple, honest pricing</p>
          <h1 className="mx-auto mt-4 max-w-3xl text-center font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22] sm:text-6xl">
            Simple pricing for every family
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-center text-lg leading-8 text-[#5C6D5F]">
            Start free. Upgrade when care gets more complex. No contracts, no ads, and no surprises.
          </p>
          <PricingCards />
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12 sm:px-6 lg:px-8">
          <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
            Full feature comparison
          </h2>
          <div className="mt-6 overflow-x-auto rounded-lg border border-[#E8E0D8] bg-white">
            <table className="w-full min-w-[720px] border-collapse">
              <thead className="bg-[#EBF4EE]">
                <tr>
                  {['Feature', 'Essential', 'Solo', 'Duo', 'Family'].map((heading) => (
                    <th key={heading} className="border-b border-[#E8E0D8] px-4 py-3 text-left text-sm font-bold text-[#1A2E22]">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row[0]} className="border-b border-[#EFE7DE] last:border-b-0">
                    {row.map((cell, index) => (
                      <td key={`${row[0]}-${index}`} className={`px-4 py-3 text-sm ${index === 0 ? 'font-semibold text-[#1A2E22]' : 'text-[#5C6D5F]'}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-5 py-12 sm:px-6 md:grid-cols-2 lg:px-8">
          {faqs.map((faq) => (
            <article key={faq.q} className="rounded-lg border border-[#E8E0D8] bg-white p-6">
              <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">{faq.q}</h2>
              <p className="mt-3 text-sm leading-6 text-[#5C6D5F]">{faq.a}</p>
            </article>
          ))}
        </section>

        <section className="bg-[#1A2E22] py-16">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-white">
              Start protecting your family today
            </h2>
            <p className="mt-4 text-base leading-7 text-white/80">Keep medications, appointments, documents, and emergency details in one calm place.</p>
            <Link href="/signup" className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-sm font-bold text-[#1A2E22] hover:bg-[#F3EEE8]">
              Start free
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
