'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BrandLogo } from '@/components/layout/brand-logo';
import { useCustomerAccess } from '@/providers/customer-access-provider';

type LandingNavProps = {
  variant?: 'default' | 'pricing';
};

/**
 * The public header.
 *
 * Which entry points appear is platform configuration, not a build-time decision: production
 * runs pre-launch with sign-in and registration closed and only the waitlist open, while
 * staging keeps everything on for testing. Both run this same component — the difference is
 * three feature flags an admin can flip from the console.
 */
export function LandingNav({ variant = 'default' }: LandingNavProps) {
  const t = useTranslations('nav');
  const { signInEnabled, registrationEnabled, waitlistEnabled } = useCustomerAccess();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const onHome = pathname === '/';
  const pricingNav = variant === 'pricing';

  const scrollToHash = useCallback(
    (hash: string) => {
      if (!hash || hash === '#') {
        return;
      }

      const id = hash.replace(/^#/, '');
      const element = document.getElementById(id);
      element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // console.log('[scrollToHash] before:', window.location.href, 'hash arg:', hash);
      router.replace(hash, { scroll: false });
      // console.log('[scrollToHash] after:', window.location.href);
    },
    [router],
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const navLink = (href: string, label: string) => (
    <a
      key={href}
      href={href}
      className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]"
      onClick={(event) => {
        if (href.startsWith('#')) {
          event.preventDefault();
          scrollToHash(href);
          close();
        }
      }}
    >
      {label}
    </a>
  );

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-200 ${
        scrolled ? 'border-[#E6EDEB] bg-white/95 shadow-[0_1px_0_rgba(30,46,40,0.04)] backdrop-blur' : 'border-transparent bg-white'
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-4 py-4 sm:px-5 lg:px-6">
        <BrandLogo className="shrink-0" ariaLabel={t('home')} priority imageClassName="w-[112px] sm:w-[140px] lg:w-[168px]" />

        <nav className="hidden items-center gap-4 md:flex lg:gap-7" aria-label={t('primaryNav')}>
          {pricingNav ? (
            <>
              <Link href="/#features" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">{t('features')}</Link>
              <Link href="/pricing" className="border-b-2 border-[#108135] pb-1 text-[17px] font-medium leading-7 text-[#1A2E22]">{t('pricing')}</Link>
              <Link href="/faq" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">{t('faq')}</Link>
              <Link href="/contact" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">{t('contact')}</Link>
            </>
          ) : (
            <>
              {onHome ? navLink('#features', t('features')) : (
                <Link href="/#features" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
                  {t('features')}
                </Link>
              )}
              {onHome ? navLink('#how-it-works', t('howItWorks')) : (
                <Link href="/#how-it-works" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
                  {t('howItWorks')}
                </Link>
              )}
              <Link href="/pricing" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
                {t('pricing')}
              </Link>
            </>
          )}

          {signInEnabled ? (
            <Link href="/login" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
              {t('signIn')}
            </Link>
          ) : null}

          {registrationEnabled ? (
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-[4px] bg-[#108135] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0D6D2D] lg:px-8 lg:py-3.5 lg:text-base"
            >
              {t(pricingNav ? 'startFreeTrial' : 'getStarted')}
            </Link>
          ) : null}

          {waitlistEnabled && !registrationEnabled ? (
            <a
              href={onHome ? '#waitlist' : '/#waitlist'}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-[4px] bg-[#108135] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0D6D2D] lg:px-8 lg:py-3.5 lg:text-base"
              onClick={(event) => {
                if (onHome) {
                  event.preventDefault();
                  scrollToHash('#waitlist');
                }
              }}
            >
              {t('joinWaitlist')}
            </a>
          ) : null}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          {registrationEnabled ? (
            <Link
              href="/pricing"
              className="whitespace-nowrap rounded-[8px] bg-[#108135] px-2.5 py-2 text-[11px] font-semibold text-white transition hover:bg-[#0D6D2D] sm:px-4 sm:py-2.5 sm:text-sm"
            >
              {t(pricingNav ? 'startFreeTrialShort' : 'getStartedShort')}
            </Link>
          ) : waitlistEnabled ? (
            <Link
              href={onHome ? '#waitlist' : '/#waitlist'}
              className="whitespace-nowrap rounded-[8px] bg-[#108135] px-2.5 py-2 text-[11px] font-semibold text-white transition hover:bg-[#0D6D2D] sm:px-4 sm:py-2.5 sm:text-sm"
              onClick={(event) => {
                if (onHome) {
                  event.preventDefault();
                  scrollToHash('#waitlist');
                }
              }}
            >
              {t('joinWaitlist')}
            </Link>
          ) : null}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DDE7E1] text-[#1A2E22] transition hover:bg-[#faf7f3]"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? t('closeMenu') : t('openMenu')}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div id="mobile-nav" className={`border-t border-[#DDE7E1] bg-white md:hidden ${open ? 'block' : 'hidden'}`}>
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-1 px-4 py-4 sm:px-5 lg:px-6">
          {pricingNav ? (
            <>
              <Link href="/#features" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>{t('features')}</Link>
              <Link href="/pricing" className="font-semibold text-[#108135]" onClick={close}>{t('pricing')}</Link>
              <Link href="/faq" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>{t('faq')}</Link>
              <Link href="/contact" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>{t('contact')}</Link>
            </>
          ) : (
            <>
              {onHome ? navLink('#features', t('features')) : <Link href="/#features" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>{t('features')}</Link>}
              {onHome ? navLink('#how-it-works', t('howItWorks')) : <Link href="/#how-it-works" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>{t('howItWorks')}</Link>}
              {onHome ? navLink('#testimonials', t('testimonials')) : <Link href="/#testimonials" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>{t('testimonials')}</Link>}
              <Link href="/pricing" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>
                {t('pricing')}
              </Link>
            </>
          )}
          {signInEnabled ? (
            <Link href="/login" className="mt-2 border-t border-[#DDE7E1] pt-3 text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>
              {t('signIn')}
            </Link>
          ) : null}

        </div>
      </div>
    </header>
  );
}
