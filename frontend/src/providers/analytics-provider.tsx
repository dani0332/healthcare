'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { LOCALES, routing } from '@/i18n/routing';
import {
  COOKIE_CONSENT_EVENT,
  COOKIE_CONSENT_KEY,
  hasAnalyticsConsent,
  readCookieConsent,
} from '@/lib/cookie-consent';
import { identifyUser, isAnalyticsConfigured, startAnalytics, stopAnalytics, trackPageView } from '@/lib/analytics';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import type { CookieConsentChoice } from '@/types/layout';

/**
 * Starts product analytics once the visitor has accepted cookies, and not before.
 *
 * Renders nothing. It exists so that consent, identity and page views are decided in one
 * place rather than being sprinkled through pages that should not have to think about it.
 */
export function AnalyticsProvider() {
  const pathname = usePathname();
  const user = useAppSelector(selectAuthUser);

  // Read from the path rather than `useLocale()`. This provider sits in the root layout,
  // above the `[locale]` segment, so there is no `NextIntlClientProvider` context here and
  // `useLocale()` throws during render — which 500s every page. It has to stay up here:
  // (protected), (auth) and admin all live outside `[locale]`, so mounting it lower would
  // lose analytics across the entire signed-in app.
  //
  // `localePrefix` is 'as-needed', so English carries no prefix and anything unrecognised
  // is the default.
  const locale = useMemo(() => {
    const first = pathname?.split('/')[1] ?? '';
    return (LOCALES as readonly string[]).includes(first) ? first : routing.defaultLocale;
  }, [pathname]);
  const [consent, setConsent] = useState<CookieConsentChoice>('pending');
  const [ready, setReady] = useState(false);
  const identified = useRef<string | null>(null);

  // The banner fires an event in this tab; another tab fires `storage`. Both matter: a
  // withdrawal in one tab should stop capturing in the others.
  useEffect(() => {
    setConsent(readCookieConsent());

    const onChoice = (event: Event) => {
      const detail = (event as CustomEvent<CookieConsentChoice>).detail;
      setConsent(detail ?? readCookieConsent());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === COOKIE_CONSENT_KEY) setConsent(readCookieConsent());
    };

    window.addEventListener(COOKIE_CONSENT_EVENT, onChoice);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(COOKIE_CONSENT_EVENT, onChoice);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!isAnalyticsConfigured) return;

    if (!hasAnalyticsConsent(consent)) {
      // Covers a visitor who accepted earlier and has now changed their mind.
      stopAnalytics();
      setReady(false);
      identified.current = null;
      return;
    }

    let cancelled = false;
    void startAnalytics().then((client) => {
      if (!cancelled) setReady(Boolean(client));
    });

    return () => {
      cancelled = true;
    };
  }, [consent]);

  useEffect(() => {
    if (!ready || !user?.id) return;
    if (identified.current === user.id) return;

    identifyUser(user.id);
    identified.current = user.id;
  }, [ready, user?.id]);

  useEffect(() => {
    if (!ready || !pathname) return;
    trackPageView(pathname, locale);
  }, [ready, pathname, locale]);

  return null;
}
