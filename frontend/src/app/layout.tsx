import './globals.css';
import { CookieConsentBanner } from '@/components/layout/cookie-consent-banner';
import { AppToaster } from '@/components/ui/toaster';
import { ReduxProvider } from '@/providers/redux-provider';
import type { RootLayoutProps } from '@/types/layout';

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body>
        <ReduxProvider>
          <div className="min-h-screen bg-[#f3eee8] text-[#1a2e22] antialiased [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer">
            {children}
          </div>
        </ReduxProvider>
        <CookieConsentBanner />
        <AppToaster />
      </body>
    </html>
  );
}
