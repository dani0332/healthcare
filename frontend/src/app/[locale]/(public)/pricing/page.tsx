import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingNav } from '@/components/landing/landing-nav';
import { PricingCards } from '@/components/subscription/pricing-cards';
import { PricingDetails } from '@/components/subscription/pricing-details';

export const metadata: Metadata = {
  title: 'Pricing - Welluna',
  description: 'Simple monthly pricing for every family. Every Welluna plan includes every feature.',
};

export default function PricingPage() {
  return (
    <div className="min-h-screen overflow-hidden bg-white text-[#1E2E28]">
      <LandingNav variant="pricing" />

      <main className="font-body">
        <section className="bg-[linear-gradient(to_bottom,#E1F0E4_0%,#E1F0E4_62%,#F7FBF8_100%)] px-4 pb-28 pt-20 sm:px-5 sm:pb-36 sm:pt-28 lg:px-6 lg:pt-32">
          <div className="mx-auto w-full max-w-[1220px] text-center">
            <p className="text-[12px] font-bold uppercase tracking-[1.6px] text-[#108135]">Pricing</p>
            <h1 className="mx-auto mt-5 max-w-[900px] text-[42px] font-semibold leading-[1.04] tracking-[-1.8px] text-[#1E2E28] sm:text-[60px] lg:text-[72px]">Simple pricing for every family.</h1>
            <p className="mx-auto mt-6 max-w-[760px] text-[17px] leading-7 text-[#1E2E28] sm:text-[19px]">Every plan comes with every feature. Just choose the size that fits your family.</p>
            <p className="mt-4 text-[15px] font-semibold leading-6 text-[#1E2E28] sm:text-[16px]">Start with a 14-day free trial. No credit card required.</p>
            <PricingCards />
          </div>
        </section>

        <PricingDetails />
      </main>

      <footer className="border-t border-[#E1EAE4] bg-white px-4 py-7 sm:px-5 lg:px-6">
        <div className="mx-auto flex w-full max-w-[1220px] flex-col gap-4 text-[13px] text-[#778E88] sm:flex-row sm:items-center sm:justify-between">
          <p>Currently available in the United States.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy" className="transition hover:text-[#1E2E28]">Privacy Policy</Link>
            <Link href="/terms" className="transition hover:text-[#1E2E28]">Terms of Service</Link>
            <span>© 2026 Welluna Inc.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
