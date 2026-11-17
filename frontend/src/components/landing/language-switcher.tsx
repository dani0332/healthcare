'use client';

import { useLocale } from 'next-intl';
import { useTransition } from 'react';
import { LOCALES, LOCALE_LABELS, type AppLocale } from '@/i18n/routing';
import { usePathname, useRouter } from '@/i18n/navigation';

/**
 * Switches language while staying on the same page.
 *
 * Both supported languages remain visible as flags so the control matches the public
 * header design. Each flag is still a fully labelled button for keyboard and screen-reader use.
 */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className={`inline-flex items-center gap-2 ${className}`} aria-label="Language">
      {LOCALES.map((option) => {
        const selected = locale === option;

        return (
          <button
            key={option}
            type="button"
            aria-label={`Switch to ${LOCALE_LABELS[option]}`}
            aria-pressed={selected}
            disabled={isPending || selected}
            onClick={() => {
              startTransition(() => {
                // `pathname` is already resolved — next-intl's hook returns the real path
                // with the locale segment stripped, so switching keeps the current page.
                router.replace(pathname, { locale: option });
              });
            }}
            className={`relative inline-flex h-8 w-8 items-center justify-center rounded-md p-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#108135]/30 ${
              selected
                ? 'after:absolute after:-bottom-2 after:left-0 after:right-0 after:h-[3px] after:rounded-full after:bg-[#108135]'
                : 'opacity-80 hover:bg-[#F1F7F3] hover:opacity-100'
            } disabled:cursor-default disabled:opacity-100`}
          >
            <LocaleFlag locale={option} />
            <span className="sr-only">{LOCALE_LABELS[option]}</span>
          </button>
        );
      })}
    </div>
  );
}

function LocaleFlag({ locale }: { locale: AppLocale }) {
  if (locale === 'es') {
    return (
      <svg width="26" height="17" viewBox="0 0 26 17" aria-hidden="true" className="rounded-[3px] shadow-[0_0_0_1px_rgba(30,46,40,0.12)]">
        <rect width="26" height="17" fill="#F1C40F" />
        <rect width="26" height="4" fill="#AA151B" />
        <rect y="13" width="26" height="4" fill="#AA151B" />
      </svg>
    );
  }

  return (
    <svg width="26" height="17" viewBox="0 0 26 17" aria-hidden="true" className="rounded-[3px] shadow-[0_0_0_1px_rgba(30,46,40,0.12)]">
      <rect width="26" height="17" fill="#fff" />
      {Array.from({ length: 7 }, (_, index) => (
        <rect key={index} y={index * 2} width="26" height="1.4" fill="#B22234" />
      ))}
      <rect width="11" height="9.5" fill="#3C3B6E" />
      <circle cx="3" cy="2.2" r="0.55" fill="#fff" />
      <circle cx="5.5" cy="2.2" r="0.55" fill="#fff" />
      <circle cx="8" cy="2.2" r="0.55" fill="#fff" />
      <circle cx="4.25" cy="4.6" r="0.55" fill="#fff" />
      <circle cx="6.75" cy="4.6" r="0.55" fill="#fff" />
      <circle cx="3" cy="7" r="0.55" fill="#fff" />
      <circle cx="5.5" cy="7" r="0.55" fill="#fff" />
      <circle cx="8" cy="7" r="0.55" fill="#fff" />
    </svg>
  );
}
