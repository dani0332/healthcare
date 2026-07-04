'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { BrandLogo } from '@/components/layout/brand-logo';
import { useMeQuery } from '@/store/api/authApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectAuthUser, selectIsAuthenticated } from '@/store/slices/authSlice';

function scrollToHash(hash: string) {
  if (!hash || hash === '#') {
    return;
  }

  const id = hash.replace(/^#/, '');
  const element = document.getElementById(id);
  element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.history.replaceState(null, '', hash);
}

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const onHome = pathname === '/';
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authUser = useAppSelector(selectAuthUser);
  useMeQuery();
  const dashboardHref = authUser?.isAdmin ? '/admin/dashboard' : '/dashboard';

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
        scrolled ? 'border-[#e8e0d8] bg-white/95 shadow-[0_1px_0_rgba(26,46,34,0.04)] backdrop-blur' : 'border-transparent bg-white'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-6 lg:px-8">
        <BrandLogo className="shrink-0" ariaLabel="Welluna home" priority imageClassName="w-[168px]" />

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          {onHome ? navLink('#features', 'Features') : (
            <Link href="/#features" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
              Features
            </Link>
          )}
          {onHome ? navLink('#how-it-works', 'How it works') : (
            <Link href="/#how-it-works" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
              How it works
            </Link>
          )}
          {onHome ? navLink('#testimonials', 'Testimonials') : (
            <Link href="/#testimonials" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
              Testimonials
            </Link>
          )}
          <Link href="/pricing" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
            Pricing
          </Link>
          {authInitialized ? (
            isAuthenticated ? (
              <Link href={dashboardHref} className="rounded-full bg-[#7BAE8A] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#6a9d79]">
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="text-[17px] font-medium leading-7 text-[#5C6D5F] transition hover:text-[#1A2E22]">
                  Sign in
                </Link>
                <Link href="/signup" className="rounded-full bg-[#7BAE8A] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#6a9d79]">
                  Get started free
                </Link>
              </>
            )
          ) : null}
        </nav>

        <div className="flex items-center gap-3 md:hidden">
          {authInitialized ? (
            <Link
              href={isAuthenticated ? dashboardHref : '/signup'}
              className="rounded-full bg-[#7BAE8A] px-4 py-2.5 text-base font-semibold text-white transition hover:bg-[#6a9d79]"
            >
              {isAuthenticated ? 'Dashboard' : 'Start free'}
            </Link>
          ) : null}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#e8e0d8] text-[#1A2E22] transition hover:bg-[#faf7f3]"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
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

      <div id="mobile-nav" className={`border-t border-[#e8e0d8] bg-white md:hidden ${open ? 'block' : 'hidden'}`}>
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4">
          {onHome ? navLink('#features', 'Features') : <Link href="/#features" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>Features</Link>}
          {onHome ? navLink('#how-it-works', 'How it works') : <Link href="/#how-it-works" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>How it works</Link>}
          {onHome ? navLink('#testimonials', 'Testimonials') : <Link href="/#testimonials" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>Testimonials</Link>}
          <Link href="/pricing" className="text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>
            Pricing
          </Link>
          {authInitialized && !isAuthenticated ? (
            <Link href="/login" className="mt-2 border-t border-[#e8e0d8] pt-3 text-[17px] font-medium leading-7 text-[#5C6D5F]" onClick={close}>
              Sign in
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
