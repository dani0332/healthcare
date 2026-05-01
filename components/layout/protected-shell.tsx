"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { MobileNav } from "@/components/layout/mobile-nav";
import { EmptySidebarProfile } from "@/components/empty-states/EmptySidebarProfile";
import { SearchBar } from '@/components/search/search-bar'

type NavBadge = {
  overdueBills: number;
  refillsDueWeek: number;
  preventiveOverdue?: number;
  overdueTodos?: number;
};

type Props = {
  children: React.ReactNode;
  fontClassName: string;
  defaultProfileId: string;
  userEmail: string;
  userInitials: string;
  greetingLine: string;
  navBadges: NavBadge;
  unreadFeedCount: number;
  isAdmin?: boolean;
  deletionScheduled?: boolean;
  deletionDueAt?: string | null;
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
  if (base === "/vitals") {
    return path === "/vitals" || path.startsWith("/vitals/");
  }
  return path === base || path.startsWith(`${base}/`);
}

function emergencyCardHref() {
  return "/qr-card";
}

function pageTitleFromPath(pathname: string) {
  if (pathname === "/dashboard" || pathname === "/") return "Dashboard";
  const rules: [string, string][] = [
    ["/medications", "Medications"],
    ["/vitals", "Health vitals"],
    ["/appointments", "Appointments"],
    ["/todos", "To-Dos"],
    ["/documents", "Documents"],
    ["/circle", "Care Circle"],
    ["/care-feed", "Care Feed"],
    ["/checkin", "Daily check-in"],
    ["/symptoms", "Symptoms"],
    ["/bills", "Bills"],
    ["/ask", "Ask AI"],
    ["/qr-card", "QR Card"],
    ["/report", "Doctor visit report"],
    ["/profile/new", "New care profile"],
  ];
  for (const [prefix, title] of rules) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return title;
  }
  const p = pathname.split("?")[0];
  if (p === "/settings") return "Settings";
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

function NavIconTodos() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M9 11l3 3L22 4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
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

function NavIconContacts() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="9" cy="7" r="4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" strokeLinecap="round" strokeLinejoin="round"/>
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

function NavIconHeartPulse() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M3 12h4l2-7 4 14 2-7h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NavIconSun() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
    </svg>
  );
}

function NavIconStethoscope() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M6 4v6a6 6 0 0012 0V4" strokeLinecap="round" />
      <path d="M18 8v1a3 3 0 006 0v-4" strokeLinecap="round" />
      <circle cx="6" cy="19" r="2" />
    </svg>
  );
}

function NavIconSettings() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function NavIconAdmin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}

function NavIconAuditLog() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" strokeLinecap="round" strokeLinejoin="round"/>
      <polyline points="14 2 14 8 20 8" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="16" y1="13" x2="8" y2="13" strokeLinecap="round"/>
      <line x1="16" y1="17" x2="8" y2="17" strokeLinecap="round"/>
      <polyline points="10 9 9 9 8 9" strokeLinecap="round"/>
    </svg>
  )
}

function NavIconGuide() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  )
}

export function ProtectedShell({
  children,
  fontClassName,
  defaultProfileId,
  userEmail,
  userInitials,
  greetingLine,
  navBadges,
  unreadFeedCount,
  isAdmin,
  deletionScheduled,
  deletionDueAt,
}: Props) {
  const pathname = usePathname();
  const isOnboarding = (pathname ?? "").startsWith("/onboarding");
  const isDashboardRoute = pathname === "/dashboard" || pathname === "/";

  const pageTitle = pageTitleFromPath(pathname ?? "");

  const sections = [
    {
      label: "Care",
      items: [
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
          href: "/todos",
          label: "To-Dos",
          icon: NavIconTodos,
          profile: false,
          badge: navBadges.overdueTodos ?? 0,
        },
        {
          href: withProfile("/vitals", defaultProfileId),
          label: "Health Vitals",
          icon: NavIconHeartPulse,
          profile: true,
        },
        {
          href: withProfile("/documents", defaultProfileId),
          label: "Documents",
          icon: NavIconFolder,
          profile: true,
        },
        {
          label: 'Caregiver Guide',
          href: '/resources',
          icon: NavIconGuide,
          profile: false,
        },
      ],
    },
    {
      label: "Wellness",
      items: [
        {
          href: withProfile("/checkin", defaultProfileId),
          label: "Daily Check-in",
          icon: NavIconSun,
          profile: true,
        },
        {
          href: defaultProfileId
            ? `/appointments?profileId=${encodeURIComponent(defaultProfileId)}&tab=preventive`
            : "/appointments?tab=preventive",
          label: "Preventive Care",
          icon: NavIconCalendar,
          profile: true,
          badge: navBadges.preventiveOverdue ?? 0,
        },
        {
          href: withProfile("/symptoms", defaultProfileId),
          label: "Symptoms",
          icon: NavIconStethoscope,
          profile: true,
        },
        {
          href: withProfile("/care-feed", defaultProfileId),
          label: "Care Feed",
          icon: NavIconNote,
          profile: true,
          badge: unreadFeedCount,
        },
        {
          href: withProfile("/ask", defaultProfileId),
          label: "Ask AI",
          icon: NavIconSpark,
          profile: true,
        },
      ],
    },
    {
      label: "Admin",
      items: [
        ...(isAdmin
          ? [
              {
                href: "/admin",
                label: "Admin",
                icon: NavIconAdmin,
                profile: false,
              },
            ]
          : []),
        {
          href: withProfile("/circle", defaultProfileId),
          label: "Care Circle",
          icon: NavIconPeople,
          profile: true,
        },
        {
          href: "/contacts",
          label: "Contacts",
          icon: NavIconContacts,
          profile: false,
        },
        {
          href: withProfile("/bills", defaultProfileId),
          label: "Bills",
          icon: NavIconBill,
          profile: true,
          badge: navBadges.overdueBills,
        },
        {
          href: "/settings",
          label: "Settings",
          icon: NavIconSettings,
          profile: false,
        },
      ],
    },
  ];

  const linkClass = (active: boolean) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
      active
        ? "bg-[#7BAE8A]/[0.18] text-[#7BAE8A]"
        : "text-white/[0.55] hover:bg-white/[0.06] hover:text-white/90"
    }`;

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col px-3 py-2" aria-label="Main">
      <Link
        href={emergencyCardHref()}
        aria-label="View emergency card"
        onClick={onNavigate}
        className="flex w-full items-center gap-3 rounded-xl border border-[#F2A97E]/40 bg-[#FDF3EC] px-3 py-2.5 text-[#C47A3A] transition-colors hover:bg-[#F2A97E]/20"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M8 8h3v3H8zM13 8h3M13 12h3M8 16h8" />
        </svg>
        <span className="text-sm font-medium text-[#C47A3A]">Emergency Card</span>
        <span className="ml-auto rounded-full bg-[#F2A97E]/20 px-1.5 py-0.5 text-[10px] text-[#C47A3A]">
          QR
        </span>
      </Link>
      <div className="my-2 border-t border-[#E8E0D8]" />
      {sections.map((section) => (
        <div key={section.label}>
          <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">
            {section.label}
          </p>
          <div className="flex flex-col gap-0.5">
            {section.items.map((item) => {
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
                    item.label === "Care Feed" ? (
                      <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#7BAE8A] px-1 text-[10px] font-semibold text-white">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    ) : (
                      <span className="min-w-[1.25rem] rounded-full bg-[#F2A97E] px-1.5 py-0.5 text-center text-[11px] font-bold text-[#1A2E22]">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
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
        className="fixed bottom-0 left-0 top-0 z-30 hidden w-[220px] flex-col border-r border-white/10 bg-[#1A2E22] text-white print:hidden md:flex"
        aria-label="Sidebar"
      >
        <div className="border-b border-white/10 px-5 py-6">
          <Link href="/dashboard" className="font-display text-xl tracking-[-0.02em]">
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-white">Care</span>
          </Link>
        </div>
        <div className="px-3 py-2">
          <SearchBar />
        </div>
        {renderNav()}
        {!defaultProfileId && <EmptySidebarProfile />}
        <div className="px-4 pb-2 flex flex-wrap gap-x-3 gap-y-1">
          <a href="/privacy" className="text-[10px] text-white/30 hover:text-white/60 transition-colors">Privacy</a>
          <a href="/hipaa" className="text-[10px] text-white/30 hover:text-white/60 transition-colors">HIPAA</a>
          <a href="/terms" className="text-[10px] text-white/30 hover:text-white/60 transition-colors">Terms</a>
          <a href="/security" className="text-[10px] text-white/30 hover:text-white/60 transition-colors">Security</a>
          <a href="/baa" className="text-[10px] text-white/30 hover:text-white/60 transition-colors">BAA</a>
          <a href="/accessibility" className="text-[10px] text-white/30 hover:text-white/60 transition-colors">Accessibility</a>
        </div>
        <div className="mt-auto border-t border-white/10 p-4">
          <Link
            href="/settings"
            className="flex items-center gap-3 rounded-xl px-2 py-2 transition-all hover:bg-white/10"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-white/60">{userEmail}</p>
              <p className="text-[11px] text-white/40">Settings</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-white/30">
              <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </Link>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-[220px] print:pl-0">
        <header className="sticky top-0 z-20 border-b border-[#E8E0D8] bg-white print:hidden">
          <div className="flex items-center justify-between bg-[#1A2E22] px-3 py-2 md:hidden">
            <span className="inline-block h-8 w-8" aria-hidden />
            <Link href="/dashboard" className="font-display text-lg tracking-[-0.02em] text-white">
              <span className="font-semibold text-[#7BAE8A]">Kin</span>
              <span className="font-normal text-white">Care</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-2 py-1 text-[10px] font-medium text-[#4A7A5C]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7BAE8A]" aria-hidden />
              HIPAA Secure
            </span>
          </div>

          <div className="hidden flex-wrap items-center gap-3 px-4 py-3 sm:px-6 md:flex">
            {!isDashboardRoute ? (
              <>
                <h1 className="font-display min-w-0 flex-1 text-lg font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-xl md:max-w-[200px]">
                  {pageTitle}
                </h1>

                <p className="order-last w-full text-center text-sm text-[#5C6D5F] sm:order-none sm:flex-1 sm:whitespace-nowrap md:text-[15px]">
                  {greetingLine}
                </p>
              </>
            ) : (
              <div className="min-w-0 flex-1" />
            )}

            <div className={`flex shrink-0 items-center gap-2 sm:gap-3 ${isDashboardRoute ? "" : "ml-auto"}`}>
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
          </div>
        </header>

        {deletionScheduled && deletionDueAt ? (
          <div className="border-b border-[#c45c4a]/20 bg-[#fdf4f2] px-4 py-3 text-center text-sm text-[#7a3d32]">
            ⚠ Your account is scheduled for deletion on{' '}
            <strong>
              {new Date(deletionDueAt).toLocaleDateString(undefined, {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </strong>
            .{' '}
            <a href="/settings" className="font-semibold underline hover:no-underline">
              Cancel deletion
            </a>
          </div>
        ) : null}
        <div className="flex-1 pb-20 md:pb-0">{children}</div>
      </div>
      <MobileNav profileId={defaultProfileId || null} isAdmin={isAdmin} unreadFeedCount={unreadFeedCount} />
    </div>
  );
}
