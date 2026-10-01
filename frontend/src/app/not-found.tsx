import Link from 'next/link';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { authRoutes } from '@/lib/routes';
import { LandingFooter } from '@/components/landing/landing-footer';
import { LandingNav } from '@/components/landing/landing-nav';

/**
 * Renders outside the `[locale]` segment, so it has to supply its own translation context —
 * `LandingNav` and `LandingFooter` both read messages now, and without a provider every 404
 * became a 500. That is worse than it sounds: broken links and typos are the most common way
 * to reach this page, and crawlers treat a 5xx very differently from a 404.
 */
export default async function NotFound() {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages}>
    <div className="min-h-screen bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <LandingNav />
      <main>
      <section className="relative flex min-h-[810px] items-center justify-center overflow-hidden bg-[#E1F0E4] px-4 py-20 sm:px-6">
        <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center whitespace-nowrap text-[420px] font-semibold leading-none tracking-[-24px] text-[#B9DEC1] opacity-45 sm:text-[520px]" aria-hidden>404</div>
      <div className="relative z-10 w-full max-w-[520px] text-center">
        <h1 className="text-[38px] font-semibold leading-[1.1] tracking-[-1px] text-[#1E2E28] sm:text-[40px]">Page Not Found</h1>
        <p className="mx-auto mt-6 max-w-[520px] text-[18px] leading-[1.4] text-[#1E2E28] sm:text-[20px]">
          The page you are looking for may have moved, or the address may have been typed incorrectly.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={authRoutes.dashboard}
            className="inline-flex h-12 items-center justify-center rounded-[8px] bg-[#108135] px-7 text-[16px] font-semibold text-white shadow-sm transition hover:bg-[#0D6D2D]"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
      </section>
      <section className="relative isolate overflow-hidden bg-[#108135] py-20">
        <img src="/images/cta-background-mark.png" alt="" className="pointer-events-none absolute left-1/2 top-1/2 z-0 w-[300px] -translate-x-1/2 -translate-y-1/2 sm:w-[350px]" />
        <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 text-center sm:px-5 lg:px-6">
          <h2 className="text-[30px] font-semibold tracking-[-0.8px] text-white sm:text-[40px]">Your Family Deserves a Better Way to Care.</h2>
          <p className="mt-5 text-[17px] leading-[1.75] text-white/80">Free for families. Always. HIPAA-aligned. No credit card needed.</p>
          <Link href="/signup" className="mt-8 inline-flex h-12 items-center justify-center rounded-[4px] bg-white px-10 text-[16px] font-semibold text-[#315C42] shadow-md">Start for free today</Link>
          <p className="mt-5 text-sm text-white/90">Join thousands of caregiving families</p>
        </div>
      </section>
      <LandingFooter />
    </main>
    </div>
    </NextIntlClientProvider>
  );
}
