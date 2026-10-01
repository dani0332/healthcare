/**
 * The locales the public site is published in.
 *
 * Code-owned, like permissions and content slugs: an admin writes translations, but cannot
 * invent a language the site has no routes or message catalog for. Adding one means adding it
 * here, adding its catalog in the frontend, and nothing else — content rows are keyed by
 * locale, so no migration is involved.
 */
export const SUPPORTED_LOCALES = ['en', 'es'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/**
 * The locale every other one falls back to.
 *
 * English is the source language: it is the one guaranteed to exist for every content slug,
 * so a page requested in Spanish before anyone has translated it renders in English rather
 * than blank. A half-translated site is normal and must stay usable.
 */
export const DEFAULT_LOCALE: Locale = 'en';

const LOCALE_SET = new Set<string>(SUPPORTED_LOCALES);

export function isSupportedLocale(value: string): value is Locale {
  return LOCALE_SET.has(value);
}

/**
 * Coerces anything that arrives from a URL, query string or header into a locale.
 *
 * Unknown values resolve to the default rather than throwing. This runs on public,
 * unauthenticated routes where a stray `?locale=fr` is far more likely to be a crawler or a
 * stale link than an attack, and a 400 there would turn a cosmetic problem into a broken page.
 */
export function resolveLocale(value: string | undefined | null): Locale {
  if (!value) {
    return DEFAULT_LOCALE;
  }

  // Accepts `es-MX` and `es_419` as `es`. Regional variants are not published separately, and
  // treating them as unknown would send a Mexican visitor to English for no reason.
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  return isSupportedLocale(base) ? base : DEFAULT_LOCALE;
}

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
};
