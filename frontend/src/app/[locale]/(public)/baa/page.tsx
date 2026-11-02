import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { ManagedContent } from '@/components/shared/managed-content';

export const metadata: Metadata = {
  title: 'Business Associate Agreement - Welluna',
  description: 'The Business Associate Agreement Welluna offers to covered entities.',
};

/**
 * Like `/hipaa`, this route used to render `null`. It now shows whatever is published under
 * `legal.baa`, falling back to a placeholder rather than an empty page.
 */
export default function BaaPage() {
  return (
    <div className="min-h-screen bg-[#F5F8F6]">
      <LandingNav />
      <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-12 sm:px-6">
        <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
          Business Associate Agreement
        </h1>

        <div className="mt-8">
          <ManagedContent
            slug="legal.baa"
            fallback={
              <div className="rounded-2xl border border-[#DDE7E1] bg-white px-6 py-8">
                <p className="leading-7 text-[#5C6D5F]">
                  Welluna&rsquo;s Business Associate Agreement is available on request for covered entities and their business
                  associates. Please get in touch and we will share the current agreement.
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
