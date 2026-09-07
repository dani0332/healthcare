import './globals.css';
import { CookieConsentBanner } from '@/components/layout/cookie-consent-banner';
import { AppToaster } from '@/components/ui/toaster';
import { ReduxProvider } from '@/providers/redux-provider';
import type { RootLayoutProps } from '@/types/layout';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { DM_Sans, Lora } from 'next/font/google';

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
    icon: '/icon.png',
    apple: '/apple-icon.png',
  },
};

export default async function RootLayout({ children }: RootLayoutProps) {
  await headers();

  return (
    <html lang="en" className={`${lora.variable} ${dmSans.variable} h-full scroll-smooth antialiased`}>
      <body>
        <ReduxProvider>
          <div className="min-h-screen bg-[#f3eee8] font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif] text-[#1a2e22] antialiased [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer">
            {children}
          </div>
        </ReduxProvider>
        <CookieConsentBanner />
        <AppToaster />
      </body>
    </html>
  );
}
