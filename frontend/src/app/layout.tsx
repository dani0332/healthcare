import './globals.css';
import { CookieConsentBanner } from '@/components/layout/cookie-consent-banner';
import { fetchCustomerAccess } from '@/lib/customer-access';
import { CustomerAccessProvider } from '@/providers/customer-access-provider';
import { AppToaster } from '@/components/ui/toaster';
import { ReduxProvider } from '@/providers/redux-provider';
import type { RootLayoutProps } from '@/types/layout';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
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
    icon: '/images/favicon.png',
    apple: '/apple-icon.png',
  },
};

export default async function RootLayout({ children }: RootLayoutProps) {
  await headers();

  // Resolved here rather than per page so the header renders with the right entry points on
  // first paint. Never throws — an unreachable API falls back to the code defaults.
  const customerAccess = await fetchCustomerAccess();

  return (
    <html lang="en" className="h-full scroll-smooth antialiased">
      <head>
      </head>
      <body>
        <ReduxProvider>
          <CustomerAccessProvider value={customerAccess}>
            <div className="min-h-screen bg-[#f3eee8] font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1a2e22] antialiased [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer">
              {children}
            </div>
          </CustomerAccessProvider>
        </ReduxProvider>
        <CookieConsentBanner />
        <AppToaster />
      </body>
    </html>
  );
}
