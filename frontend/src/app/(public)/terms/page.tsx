import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { TermsScrollReporter } from '@/components/legal/terms-scroll-reporter';
import { TERMS_EFFECTIVE_DATE, TERMS_LAST_UPDATED, TERMS_TEXT } from '@/lib/legal/terms';

export const metadata: Metadata = {
  title: 'Terms of Service - Welluna',
  description: 'The terms that govern your use of the Welluna platform and services.',
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]">
      <LandingNav />
      <TermsScrollReporter />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-5 sm:py-16 lg:px-6">
          <section className="border-b border-[#E6EDEB] pb-10 sm:pb-14">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Legal</p>
            <h1 className="mt-3 text-[36px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[48px]">
              Terms of Service
            </h1>
            <p className="mt-4 text-[14px] leading-6 text-[#778E88]">
              Effective Date: {TERMS_EFFECTIVE_DATE}
              <br />
              Last Updated: {TERMS_LAST_UPDATED}
            </p>
            <p className="mt-6 max-w-3xl text-[18px] leading-[1.6] text-[#5C6D5F]">
              These terms explain the rules and responsibilities that apply when you access or use the Welluna platform and services.
            </p>
          </section>

          <section className="border-b border-[#E6EDEB] py-10 sm:py-12" aria-label="Terms of Service">
            <pre className="max-w-4xl whitespace-pre-wrap break-words font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[16px] leading-[1.75] text-[#5C6D5F]">
              {TERMS_TEXT}
            </pre>
          </section>

          <div className="flex flex-wrap items-center gap-3 pt-8">
            <Link href="/" className="inline-flex rounded-[8px] bg-[#108135] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0D6D2D]">
              Back to home
            </Link>
            <Link href="/privacy" className="inline-flex rounded-[8px] border border-[#E1F0E4] bg-white px-5 py-3 text-sm font-semibold text-[#108135] transition hover:bg-[#F7FBF8]">
              Privacy Policy
            </Link>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
