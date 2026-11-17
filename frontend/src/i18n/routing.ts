import { defineRouting } from 'next-intl/routing';

/**
 * The public site's languages and how they appear in the URL.
 *
 * Mirrors `backend/src/modules/platform-content/locales.ts`. The two lists have to agree:
 * the backend decides which locale an admin can write content in, this one decides which
 * URLs exist. Adding a language means adding it in both places plus a message catalog.
 */
export const LOCALES = ['en', 'es'] as const;
export type AppLocale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<AppLocale, string> = {
  en: 'English',
  es: 'Español',
};

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: 'en',

  /**
   * English stays at `/pricing`, Spanish lives at `/es/pricing`.
   *
   * `as-needed` rather than `always` because the English URLs are already indexed and
   * shared — moving them to `/en/…` would invalidate every existing link and search result
   * for the sake of symmetry nobody asked for.
   */
  localePrefix: 'as-needed',

  /**
   * Off deliberately. With detection on, a visitor whose browser is set to Spanish is
   * redirected from `/pricing` to `/es/pricing` — which means the canonical English URL
   * sometimes serves a redirect, and crawlers index whichever language the crawler happened
   * to advertise. Language is chosen by the switcher, and that choice is remembered in the
   * `NEXT_LOCALE` cookie.
   */
  localeDetection: false,
});
