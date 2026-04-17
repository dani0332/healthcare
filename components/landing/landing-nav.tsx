"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

function scrollToHash(hash: string) {
  if (!hash || hash === "#") return;
  const id = hash.replace(/^#/, "");
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
  window.history.replaceState(null, "", hash);
}

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const onHome = pathname === "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const navLink = (href: string, label: string) => (
    <a
      key={href}
      href={href}
      className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]"
      onClick={(e) => {
        if (href.startsWith("#")) {
          e.preventDefault();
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
      className={`sticky top-0 z-50 transition-all duration-200 ${
        scrolled
          ? "border-b border-[var(--cream-dark)] bg-[var(--white)] shadow-[0_1px_0_rgba(26,46,34,0.04)]"
          : "border-b border-transparent bg-[var(--white)]"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-6">
        <Link
          href="/"
          className="group flex shrink-0 items-baseline gap-0 transition-opacity duration-200 hover:opacity-90"
          onClick={() => {
            close();
          }}
        >
          <span className="font-display text-xl font-semibold tracking-[-0.02em] text-[var(--green)] sm:text-2xl">
            Kin
          </span>
          <span className="font-display text-xl font-normal tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl">
            Care
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {onHome ? navLink("#features", "Features") : <Link key="/#features" href="/#features" className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]">Features</Link>}
          {onHome ? navLink("#how-it-works", "How it works") : <Link key="/#how-it-works" href="/#how-it-works" className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]">How it works</Link>}
          {onHome ? navLink("#testimonials", "Testimonials") : <Link key="/#testimonials" href="/#testimonials" className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]">Testimonials</Link>}
          <Link
            href="/pricing"
            className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]"
          >
            Pricing
          </Link>
          <Link
            href="/login"
            className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-[var(--green)] px-5 py-2 text-sm font-medium text-white transition-all duration-200 hover:bg-[var(--green-dark)]"
          >
            Get started free
          </Link>
        </nav>

        <div className="flex items-center gap-3 md:hidden">
          <Link
            href="/signup"
            className="rounded-full bg-[var(--green)] px-4 py-2 text-sm font-medium text-white transition-all duration-200 hover:bg-[var(--green-dark)]"
          >
            Get started
          </Link>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--cream-dark)] text-[var(--text-primary)] transition-all duration-200 hover:bg-[var(--cream)]"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">Menu</span>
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

      <div
        id="mobile-nav"
        className={`border-t border-[var(--cream-dark)] bg-[var(--white)] md:hidden ${
          open ? "block" : "hidden"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4">
          {onHome ? navLink("#features", "Features") : <Link key="/#features-mobile" href="/#features" className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]" onClick={close}>Features</Link>}
          {onHome ? navLink("#how-it-works", "How it works") : <Link key="/#how-it-works-mobile" href="/#how-it-works" className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]" onClick={close}>How it works</Link>}
          {onHome ? navLink("#testimonials", "Testimonials") : <Link key="/#testimonials-mobile" href="/#testimonials" className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]" onClick={close}>Testimonials</Link>}
          <Link
            href="/pricing"
            className="text-[17px] leading-[1.75] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]"
            onClick={close}
          >
            Pricing
          </Link>
          <Link
            href="/login"
            className="mt-2 border-t border-[var(--cream-dark)] pt-3 text-[17px] text-[var(--text-secondary)] transition-all duration-200 hover:text-[var(--text-primary)]"
            onClick={close}
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
