import './globals.css';
import { CookieConsentBanner } from '@/components/layout/cookie-consent-banner';
import { AppToaster } from '@/components/ui/toaster';
import { ReduxProvider } from '@/providers/redux-provider';
import type { RootLayoutProps } from '@/types/layout';
import type { Metadata } from 'next';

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

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className="h-full scroll-smooth antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Lora:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ReduxProvider>
          <div className="min-h-screen bg-[#f3eee8] font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1a2e22] antialiased [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer">
            {children}
          </div>
        </ReduxProvider>
        <CookieConsentBanner />
        <AppToaster />
      </body>
    </html>
  );
}
