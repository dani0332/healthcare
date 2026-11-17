import type { Metadata } from 'next';
import { LandingFooter } from '@/components/landing/landing-footer';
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
        <section className="bg-[linear-gradient(to_bottom,#E1F0E4_0%,#E1F0E4_62%,#F7FBF8_100%)] px-4 pb-16 pt-20 sm:px-5 sm:pb-20 sm:pt-28 lg:px-6 lg:pb-24 lg:pt-32">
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

      <LandingFooter />
    </div>
  );
}
