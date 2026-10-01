'use client';

import { useLocale } from 'next-intl';
import { useTransition } from 'react';
import { LOCALES, LOCALE_LABELS, type AppLocale } from '@/i18n/routing';
import { usePathname, useRouter } from '@/i18n/navigation';

/**
 * Switches language while staying on the same page.
 *
 * `usePathname` here is the locale-aware one from `@/i18n/navigation`, which returns the path
 * *without* the locale segment — so replacing the locale keeps the visitor where they were
 * instead of dropping them on the home page, which is what naive switchers do.
 *
 * Rendered as a real `<select>`: it is a short list, it needs no custom keyboard handling,
 * and it is the one control on the page a visitor who cannot read the current language has
 * to be able to operate.
 */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <label className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="sr-only">{LOCALE_LABELS[locale]}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="text-[#5C6D5F]">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
      </svg>
      <select
        value={locale}
        disabled={isPending}
        onChange={(event) => {
          const next = event.target.value as AppLocale;
          startTransition(() => {
            // `pathname` here is already resolved — next-intl's hook returns the real path
            // with the locale segment stripped, not a route template — so switching keeps
            // the visitor on the same page rather than bouncing them home.
            router.replace(pathname, { locale: next });
          });
        }}
        className="cursor-pointer appearance-none bg-transparent pr-1 text-[15px] font-medium text-[#5C6D5F] outline-none transition hover:text-[#1A2E22] focus-visible:ring-2 focus-visible:ring-[#108135]/25 disabled:opacity-60"
      >
        {LOCALES.map((option) => (
          <option key={option} value={option}>
            {LOCALE_LABELS[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
