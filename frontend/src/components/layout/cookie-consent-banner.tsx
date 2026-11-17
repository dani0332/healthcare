'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { isAnalyticsConfigured } from '@/lib/analytics';
import { readCookieConsent, writeCookieConsent } from '@/lib/cookie-consent';
import type { CookieConsentChoice } from '@/types/layout';

/**
 * The cookie notice.
 *
 * Accept and Reject used to do the same thing: dismiss the banner. Nothing optional was ever
 * loaded, so the notice could honestly say "essential cookies only". Product analytics is
 * optional, so the wording and the buttons both have to mean something now — Accept is what
 * starts it, and Reject keeps it off.
 */
export function CookieConsentBanner() {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    setChoice(readCookieConsent());
  }, []);

  if (choice !== 'pending') {
    return null;
  }

  const persistChoice = (nextChoice: Exclude<CookieConsentChoice, 'pending'>) => {
    setChoice(nextChoice);
    writeCookieConsent(nextChoice);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[1000] px-4 sm:px-6 lg:px-8">
      <div className="pointer-events-auto mx-auto max-w-5xl rounded-2xl border border-[#DCE8E0] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.14)] sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-bold text-[#1a2e22]">
              {isAnalyticsConfigured ? 'Cookies on Welluna' : 'Essential cookies only'}
            </p>
            <p className="max-w-3xl text-sm leading-6 text-[#5c6d5f]">
              Welluna uses strictly necessary cookies to keep your session secure and remember your preferences.
              {isAnalyticsConfigured ? (
                <>
                  {' '}
                  If you accept, we also measure which parts of the app get used so we can improve them. That never
                  includes health information: no medications, symptoms, documents or the names of the people you care
                  for.
                </>
              ) : null}{' '}
              Read more in the{' '}
              <Link href="/privacy" className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => persistChoice('dismissed')}
              className="inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-[#B8D9C2] px-4 text-sm font-semibold text-[#315C42] transition hover:bg-[#EBF4EE] focus:outline-none focus:ring-2 focus:ring-[#108135]/25 sm:px-5"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => persistChoice('accepted')}
              className="inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-[#108135] px-4 text-sm font-semibold text-white transition hover:bg-[#0B722F] focus:outline-none focus:ring-2 focus:ring-[#108135]/25 sm:px-5"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
