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
/**
 * No `next/font/google` here, deliberately.
 *
 * DM Sans and Lora used to be imported and configured on this page, and then nothing used
 * them: the variables they define were never put on `<html>`, and `globals.css` redefines
 * `--font-dm-sans` and `--font-lora` to resolve to Inter anyway. Both families were being
 * downloaded at build time purely to be thrown away.
 *
 * That download is also what broke the staging deploy. `next/font/google` fetches from
 * Google at build time, so a runner that cannot reach `fonts.gstatic.com` fails the build —
 * and Turbopack surfaced it as "next/font/google queries have exactly one entry", which
 * reads like a syntax problem rather than a network one. It only bit in CI because a local
 * build serves the fonts from `.next/cache`.
 *
 * Inter and Nunito Sans are self-hosted in `public/fonts` and declared with `@font-face` in
 * `globals.css`, so the app's typography does not depend on Google being reachable.
 */

/**
 * The origin that absolute URLs in page metadata are built against.
 *
 * Read from the environment rather than written here, so moving the app to its own
 * hostname is a configuration change. This was hardcoded to `https://getwelluna.com`, and
 * every Open Graph and canonical URL would have kept pointing there after the move.
 */
const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://getwelluna.com';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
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
            <div className="min-h-screen bg-[#F5F8F6] font-body text-[#1a2e22] antialiased [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer">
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
