import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';

/**
 * Loads the message catalog for the locale the router resolved.
 *
 * An unknown locale falls back to the default rather than throwing — this runs on public
 * pages reached by crawlers and stale links, where a 500 would turn a cosmetic problem into
 * an outage.
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
