import './globals.css';
import { CookieConsentBanner } from '@/components/layout/cookie-consent-banner';
import { AnalyticsProvider } from '@/providers/analytics-provider';
import { fetchCustomerAccess } from '@/lib/customer-access';
import { CustomerAccessProvider } from '@/providers/customer-access-provider';
import { PlanLimitProvider } from '@/components/subscription/plan-limit-dialog';
import { AppToaster } from '@/components/ui/toaster';
import { ReduxProvider } from '@/providers/redux-provider';
import type { RootLayoutProps } from '@/types/layout';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
// Turbopack in Next 16 resolves next/font/google one family per import statement; two
// families in a single statement fail the production build with "queries have exactly one
// entry". Only bites on a cold cache, which is why `npm run build` (and therefore the Docker
// build) hit it while an incremental `next build` did not.
import { DM_Sans } from 'next/font/google';
import { Lora } from 'next/font/google';

const lora = Lora({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-lora',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://getwelluna.com'),
  applicationName: 'Welluna',
  title: {
    default: 'Welluna · Care Coordinated',
    template: '%s · Welluna',
  },
  description: 'Care, coordinated. Family, connected.',
  icons: {
    // iOS ignores an SVG apple-touch-icon outright and falls back to a letter tile, which is
    // where the large "W" on the home screen came from. It needs a real PNG at a declared
    // size, opaque — a transparent one composites against black on some iOS versions.
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/images/logo_icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/site.webmanifest',
};

export default async function RootLayout({ children }: RootLayoutProps) {
  await headers();

  // Resolved here rather than per page so the header renders with the right entry points on
  // first paint. Never throws — an unreachable API falls back to the code defaults.
  const customerAccess = await fetchCustomerAccess();

  // `<html>` lives here, above the [locale] segment, so the locale has to be read from the
  // request rather than from route params. Hardcoding `en` told screen readers and search
  // engines that every Spanish page was English — which breaks pronunciation, hyphenation
  // and hreflang all at once.
  //
  // Guarded because this layout renders for URLs with an unconfigured locale too, such as a
  // hand-typed /fr/pricing. `getLocale` throws on those, and throwing *here* turned what
  // should be a 404 into a 500 — the root layout is above the [locale] segment, so it runs
  // before that segment gets the chance to call `notFound()`.
  let locale: string = routing.defaultLocale;
  try {
    locale = await getLocale();
  } catch {
    // Left at the default; the [locale] layout below answers with a 404.
  }

  return (
    <html lang={locale} className="h-full scroll-smooth antialiased">
      <head>
      </head>
      <body>
        <ReduxProvider>
          {/* Inside the Redux provider because it identifies by the signed-in user's id, and
              above the page tree so a route change is one page view rather than none. */}
          <AnalyticsProvider />
          <CustomerAccessProvider value={customerAccess}>
            <PlanLimitProvider>
            <div className="min-h-screen bg-[#F5F8F6] font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1a2e22] antialiased [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer">
              {children}
            </div>
            </PlanLimitProvider>
          </CustomerAccessProvider>
        </ReduxProvider>
        <CookieConsentBanner />
        <AppToaster />
      </body>
    </html>
  );
}
