import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { ManagedContent } from '@/components/shared/managed-content';

export const metadata: Metadata = {
  title: 'HIPAA Notice - Welluna',
  description: 'Welluna’s notice of privacy practices for protected health information.',
};

/**
 * This route previously rendered `null` — a linked page that showed nothing at all. It now
 * renders whatever an admin publishes under `legal.hipaa`, with the placeholder below until
 * the real notice is reviewed and published.
 */
export default function HipaaPage() {
  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <LandingNav />
      <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-12 sm:px-6">
        <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
          HIPAA Notice
        </h1>

        <div className="mt-8">
          <ManagedContent
            slug="legal.hipaa"
            fallback={
              <div className="rounded-2xl border border-[#DDE7E1] bg-white px-6 py-8">
                <p className="leading-7 text-[#5C6D5F]">
                  Welluna&rsquo;s notice of privacy practices is being prepared. For questions about how your health information is
                  handled in the meantime, see our{' '}
                  <a href="/privacy" className="text-[#315C42] underline underline-offset-2">
                    Privacy Policy
                  </a>{' '}
                  or contact us.
                </p>
              </div>
            }
          />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
