"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { useCallback, useEffect, useState } from "react";

type NavBadge = {
  overdueBills: number;
  refillsDueWeek: number;
};

type Props = {
  children: React.ReactNode;
  fontClassName: string;
  defaultProfileId: string;
  userEmail: string;
  userInitials: string;
  greetingLine: string;
  navBadges: NavBadge;
};

function withProfile(path: string, profileId: string) {
  if (!profileId) return "/dashboard";
  return `${path}?profileId=${encodeURIComponent(profileId)}`;
}

function navActive(pathname: string, href: string, profileLess: boolean) {
  const path = (pathname ?? "").split("?")[0];
  const base = href.split("?")[0];
  if (profileLess) {
    return path === base || (base === "/dashboard" && path === "/");
  }
  if (base === "/medications") {
    return path.startsWith("/medications");
  }
  return path === base || path.startsWith(`${base}/`);
}

function pageTitleFromPath(pathname: string) {
  if (pathname === "/dashboard" || pathname === "/") return "Dashboard";
  const rules: [string, string][] = [
    ["/medications", "Medications"],
    ["/appointments", "Appointments"],
    ["/documents", "Documents"],
    ["/circle", "Care Circle"],
    ["/notes", "Notes"],
    ["/bills", "Bills"],
    ["/ask", "Ask AI"],
    ["/qr-card", "QR Card"],
    ["/profile/new", "New care profile"],
  ];
  for (const [prefix, title] of rules) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return title;
  }
  return "KinCare";
}

function NavIconDashboard() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path
        d="M4 10.5 12 4l8 6.5V19a1 1 0 01-1 1h-5v-7H10v7H5a1 1 0 01-1-1v-8.5z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NavIconPill() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <rect x="6" y="8" width="12" height="8" rx="2" />
      <path d="M9 8V6a3 3 0 016 0v2" />
    </svg>
  );
}

function NavIconCalendar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 11h16" />
    </svg>
  );
}

function NavIconFolder() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M4 6h6l2 2h8v12H4V6z" strokeLinejoin="round" />
    </svg>
  );
}

function NavIconPeople() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="9" cy="8" r="3" />
      <path d="M4 19v-1a4 4 0 014-4h2a4 4 0 014 4v1" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M20 19v0a3 3 0 00-3-3h-1" />
    </svg>
  );
}

function NavIconNote() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M6 4h9l3 3v13a1 1 0 01-1 1H6a1 1 0 01-1-1V5a1 1 0 011-1z" strokeLinejoin="round" />
      <path d="M9 12h6M9 16h4" />
    </svg>
  );
}

function NavIconBill() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M9 9h6M9 13h4" />
    </svg>
  );
}

function NavIconSpark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M12 3l1.2 4.2L17 8l-3.8 1L12 15l-1.2-4.2L7 8l3.8-1L12 3z" strokeLinejoin="round" />
    </svg>
  );
}

export function ProtectedShell({
  children,
  fontClassName,
  defaultProfileId,
  userEmail,
  userInitials,
  greetingLine,
  navBadges,
}: Props) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isOnboarding = (pathname ?? "").startsWith("/onboarding");

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, closeDrawer]);

  const pageTitle = pageTitleFromPath(pathname ?? "");

  const items = [
    { href: "/dashboard", label: "Dashboard", icon: NavIconDashboard, profile: false },
    {
      href: withProfile("/medications", defaultProfileId),
      label: "Medications",
      icon: NavIconPill,
      profile: true,
      badge: navBadges.refillsDueWeek,
    },
    {
      href: withProfile("/appointments", defaultProfileId),
      label: "Appointments",
      icon: NavIconCalendar,
      profile: true,
    },
    {
      href: withProfile("/documents", defaultProfileId),
      label: "Documents",
      icon: NavIconFolder,
      profile: true,
    },
    {
      href: withProfile("/circle", defaultProfileId),
      label: "Care Circle",
      icon: NavIconPeople,
      profile: true,
    },
    {
      href: withProfile("/notes", defaultProfileId),
      label: "Notes",
      icon: NavIconNote,
      profile: true,
    },
    {
      href: withProfile("/bills", defaultProfileId),
      label: "Bills",
      icon: NavIconBill,
      profile: true,
      badge: navBadges.overdueBills,
    },
    {
      href: withProfile("/ask", defaultProfileId),
      label: "Ask AI",
      icon: NavIconSpark,
      profile: true,
    },
  ] as const;

  const linkClass = (active: boolean) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
      active
        ? "bg-[#7BAE8A]/[0.18] text-[#7BAE8A]"
        : "text-white/[0.55] hover:bg-white/[0.06] hover:text-white/90"
    }`;

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4" aria-label="Main">
      {items.map((item) => {
        const active = navActive(pathname ?? "", item.href, !item.profile);
        const Icon = item.icon;
        const badge = "badge" in item ? item.badge : undefined;
        return (
          <Link
            key={item.label}
            href={item.href}
            className={linkClass(active)}
            onClick={onNavigate}
          >
            <span className="opacity-90" aria-hidden>
              <Icon />
            </span>
            <span className="flex-1">{item.label}</span>
            {typeof badge === "number" && badge > 0 ? (
              <span className="min-w-[1.25rem] rounded-full bg-[#F2A97E] px-1.5 py-0.5 text-center text-[11px] font-bold text-[#1A2E22]">
                {badge > 99 ? "99+" : badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  if (isOnboarding) {
    return (
      <div
        className={`kincare-protected min-h-screen ${fontClassName} font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif]`}
      >
        <div className="flex min-h-screen flex-col">{children}</div>
      </div>
    );
  }

  return (
    <div
      className={`kincare-protected min-h-screen ${fontClassName} font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif]`}
    >
      {/* Desktop sidebar */}
      <aside
        className="fixed bottom-0 left-0 top-0 z-30 hidden w-[220px] flex-col border-r border-white/10 bg-[#1A2E22] text-white lg:flex"
        aria-label="Sidebar"
      >
        <div className="border-b border-white/10 px-5 py-6">
          <Link href="/dashboard" className="font-display text-xl tracking-[-0.02em]">
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-white">Care</span>
          </Link>
        </div>
        {renderNav()}
        <div className="mt-auto border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
              {userInitials}
            </div>
            <p className="truncate text-xs text-white/60">{userEmail}</p>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 lg:hidden ${
          drawerOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!drawerOpen}
        onClick={closeDrawer}
      />
      <aside
        className={`fixed bottom-0 left-0 top-0 z-50 flex w-[min(288px,88vw)] max-w-full flex-col border-r border-white/10 bg-[#1A2E22] text-white shadow-xl transition-transform duration-200 ease-out lg:hidden ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-hidden={!drawerOpen}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <Link href="/dashboard" className="font-display text-xl tracking-[-0.02em]" onClick={closeDrawer}>
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-white">Care</span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-2 text-white/70 transition-all duration-200 hover:bg-white/10 hover:text-white"
            aria-label="Close menu"
            onClick={closeDrawer}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {renderNav(closeDrawer)}
        <div className="mt-auto border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
              {userInitials}
            </div>
            <p className="truncate text-xs text-white/60">{userEmail}</p>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[220px]">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-[#E8E0D8] bg-white px-4 py-3 sm:px-6">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E8E0D8] text-[#1A2E22] transition-all duration-200 hover:bg-[#F3EEE8] lg:hidden"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          <h1 className="font-display min-w-0 flex-1 text-lg font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-xl lg:max-w-[200px]">
            {pageTitle}
          </h1>

          <p className="order-last w-full text-center text-sm text-[#5C6D5F] sm:order-none sm:flex-1 sm:whitespace-nowrap lg:text-[15px]">
            {greetingLine}
          </p>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-2.5 py-1 text-xs font-medium text-[#4A7A5C] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7BAE8A]" aria-hidden />
              HIPAA Secure
            </span>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-1.5 text-xs font-semibold text-[#1A2E22] transition-all duration-200 hover:border-[#7BAE8A]/40 hover:bg-white sm:px-4 sm:text-sm"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
