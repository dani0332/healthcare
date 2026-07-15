'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { CookieConsentChoice } from '@/types/layout';

const STORAGE_KEY = 'kincare-cookie-consent';

export function CookieConsentBanner() {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'accepted' || stored === 'dismissed') {
        setChoice(stored);
      } else {
        setChoice('pending');
      }
    } catch {
      setChoice('pending');
    }
  }, []);

  if (choice !== 'pending') {
    return null;
  }

  const persistChoice = (nextChoice: Exclude<CookieConsentChoice, 'pending'>) => {
    setChoice(nextChoice);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextChoice);
    } catch {
      // Ignore storage failures.
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[1000] px-4 sm:px-6 lg:px-8">
      <div className="pointer-events-auto mx-auto max-w-5xl rounded-[1.5rem] border border-[#e8e0d8] bg-[#fffdfb] p-4 shadow-[0_18px_40px_rgba(26,46,34,0.14)] sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-bold text-[#1a2e22]">Essential cookies only</p>
            <p className="max-w-3xl text-sm leading-6 text-[#5c6d5f]">
              Welluna uses strictly necessary cookies to keep your session secure and remember your preferences.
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
              className="inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-[#e6ddd3] px-4 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3] focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/30 sm:px-5"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => persistChoice('accepted')}
              className="inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-[#3B6B4E] px-4 text-sm font-semibold text-white transition hover:bg-[#315C42] focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/30 sm:px-5"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
