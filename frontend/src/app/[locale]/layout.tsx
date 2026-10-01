import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';

/**
 * Wraps the public site in its locale.
 *
 * Deliberately not a second `<html>` document — the root layout above still owns `<html>`,
 * `<body>`, fonts and the Redux and customer-access providers. This segment adds only the
 * translation context, so the authenticated app and the admin console, which live outside
 * `[locale]`, keep working untouched.
 */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // A locale we do not publish is a 404 rather than a silent fallback. The router only ever
  // sends real locales here, so reaching this means a hand-typed `/fr/pricing` — and
  // quietly serving English at a French URL would let search engines index it as French.
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
