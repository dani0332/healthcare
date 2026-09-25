import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { ManagedContent } from '@/components/shared/managed-content';

export const metadata: Metadata = {
  title: 'Careers at Welluna',
  description: 'Careers at Welluna.',
};

export default async function CareersPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <LandingNav />
      <main className="flex-1">
        <section className="bg-white px-4 pb-4 pt-12 sm:px-5 sm:pb-6 sm:pt-16 lg:px-6">
          <div className="mx-auto w-full max-w-[1280px]">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Join the mission</p>
            <h1 className="mt-3 max-w-3xl text-[36px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[48px]">Careers at Welluna</h1>
            <p className="mt-5 max-w-2xl text-[18px] leading-[1.55] text-[#5C6D5F] sm:text-[20px]">Help us build a calmer, more connected way for families to care.</p>
          </div>
        </section>
        <section className="bg-white px-4 pb-12 pt-0 sm:px-5 sm:pb-16 lg:px-6">
        <article className="mx-auto w-full max-w-[1280px]">
          <ManagedContent
            slug="marketing.careers"
            fallback={
              <>
          <h2 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.6px] text-[#1E2E28]">No open roles right now</h2>

          <div className="mt-6 space-y-6 text-[16px] leading-[1.75] text-[#5C6D5F]">
            <p>
              Thank you for your interest in joining Welluna. We're a small team building tools to help families take
              care of the people they love - and right now, that team is just getting started.
            </p>
            <p>
              We don't have any open positions at the moment, but we're always glad to hear from people who care about
              this mission. If you'd like to be considered for future opportunities, send your resume to{' '}
              <a href="mailto:careers@getwelluna.com" className="font-semibold text-[#315C42] underline underline-offset-4">
                careers@getwelluna.com
              </a>
              . Let us know what you're passionate about and where you think you'd fit.
            </p>
            <p>We'll keep your information on file and reach out if something opens up that feels like the right match.</p>
          </div>
              </>
            }
          />
        </article>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
