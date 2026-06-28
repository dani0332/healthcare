'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import clsx from 'clsx';
import { useMeQuery, useLogoutMutation } from '@/store/api/authApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectAuthStatus, selectAuthUser, selectIsAuthenticated } from '@/store/slices/authSlice';
import type { ProtectedShellProps, NavItem } from '@/types/layout';
import {
  appointmentRoutes,
  askRoutes,
  authRoutes,
  billRoutes,
  caregiverGuideRoutes,
  careFeedRoutes,
  circleRoutes,
  checkinRoutes,
  checkoutRoutes,
  contactRoutes,
  documentRoutes,
  medicationRoutes,
  preventiveCareRoutes,
  profileRoutes,
  qrRoutes,
  symptomRoutes,
  todoRoutes,
  vitalRoutes,
} from '@/lib/routes';
import { isOnboardingComplete, resolveOnboardingResumePath } from '@/lib/onboarding';
import { SidebarNav } from './sidebar-nav';
import { MobileNav } from './mobile-nav';
import { SessionTimeoutController } from './session-timeout-controller';
import { BrandLogo } from './brand-logo';
import { HeaderSearchToggle } from '@/components/search/search-bar';
import { HeaderProfileDropdown } from './header-profile-dropdown';

const navItems: NavItem[] = [
  { href: authRoutes.dashboard, label: 'Dashboard', hint: 'Security and account overview', section: 'Care' },
  { href: medicationRoutes.list, label: 'Medications', hint: 'Prescriptions and refill planning', section: 'Care' },
  { href: appointmentRoutes.list, label: 'Appointments', hint: 'Visits, timing, and care notes', section: 'Care' },
  { href: todoRoutes.list, label: 'To-Dos', hint: 'To-dos, ownership, and follow-up', section: 'Care' },
  { href: vitalRoutes.list, label: 'Health Vitals', hint: 'Trends, readings, and recent entries', section: 'Care' },
  { href: documentRoutes.list, label: 'Documents', hint: 'Private records and uploads', section: 'Care' },
  { href: profileRoutes.list, label: 'Profiles', hint: 'People, health details, and photos', section: 'Care' },
  { href: caregiverGuideRoutes.list, label: 'Caregiver Guide', hint: 'Caregiver checklist and resources', section: 'Care' },
  { href: checkinRoutes.list, label: 'Daily Check-in', hint: 'Mood, sleep, appetite, and medication notes', section: 'Wellness' },
  { href: preventiveCareRoutes.list, label: 'Preventive Care', hint: 'Screenings and due reminders', section: 'Wellness' },
  { href: symptomRoutes.list, label: 'Symptoms', hint: 'Symptoms, severity, notes, and photos', section: 'Wellness' },
  { href: careFeedRoutes.list, label: 'Care Feed', hint: 'Shared updates, notes, and replies', section: 'Wellness' },
  { href: circleRoutes.list, label: 'Care Circle', hint: 'Invites, shared access, and roles', section: 'Manage' },
  { href: contactRoutes.list, label: 'Contacts', hint: 'Providers, legal contacts, and helpers', section: 'Manage' },
  { href: billRoutes.list, label: 'Bills', hint: 'Premiums, utilities, and care expenses', section: 'Manage' },
];

export function ProtectedShell({ children, hideNavigation = false }: ProtectedShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const authInitialized = useAppSelector(selectAuthInitialized);
  const authStatus = useAppSelector(selectAuthStatus);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const shouldHydrateSession = !authInitialized || !isAuthenticated;
  const { isLoading: isMeLoading, isFetching: isMeFetching } = useMeQuery(undefined, {
    skip: !shouldHydrateSession,
  });
  const [logout] = useLogoutMutation();
  const isResolvingSession = !authInitialized || (!isAuthenticated && (authStatus === 'loading' || isMeLoading || isMeFetching));
  const isAdminArea = pathname.startsWith('/admin');

  useEffect(() => {
    if (isResolvingSession) {
      return;
    }

    if (!isAuthenticated) {
      router.replace(authRoutes.userLogin);
      return;
    }

    if (!user?.isAdmin && !isOnboardingComplete(user)) {
      router.replace(resolveOnboardingResumePath(user));
    }
  }, [isAuthenticated, isResolvingSession, router, user]);

  const pageTitle = useMemo(() => {
    if (pathname.startsWith('/admin/dashboard/audit')) return 'Platform Audit Log';
    if (pathname.startsWith('/admin/dashboard/users')) return 'User Management';
    if (pathname.startsWith('/admin/dashboard') || pathname === '/admin') return 'Admin Dashboard';

    if (pathname.startsWith(profileRoutes.list)) {
      if (pathname.startsWith(profileRoutes.create)) return 'Create profile';
      if (pathname.match(/^\/profiles\/[^/]+\/edit$/)) return 'Edit profile';
      if (pathname.match(/^\/profiles\/[^/]+$/)) return 'Care profile';
      return 'Profiles';
    }

    if (pathname.startsWith('/search')) {
      return 'Search';
    }

    if (pathname.startsWith(askRoutes.list)) {
      return 'Ask AI';
    }

    if (pathname.startsWith(checkoutRoutes.list)) {
      return 'Checkout';
    }

    if (pathname.startsWith(appointmentRoutes.list)) {
      return 'Appointments';
    }

    if (pathname.startsWith(billRoutes.list)) {
      return 'Bills';
    }

    if (pathname.startsWith(checkinRoutes.list)) {
      return 'Daily check-in';
    }

    if (pathname.startsWith(contactRoutes.list)) {
      return 'Contacts';
    }

    if (pathname.startsWith(careFeedRoutes.list)) {
      return 'Care Feed';
    }

    if (pathname.startsWith(symptomRoutes.list)) {
      return 'Symptoms';
    }

    if (pathname.startsWith(preventiveCareRoutes.list)) {
      return 'Preventive care';
    }

    if (pathname.startsWith(documentRoutes.list)) {
      return 'Documents';
    }

    if (pathname.startsWith(qrRoutes.list)) {
      return 'QR card';
    }

    if (pathname.startsWith(circleRoutes.list)) {
      return 'Care circle';
    }

    if (pathname.startsWith(caregiverGuideRoutes.list)) {
      return 'Caregiver guide';
    }

    if (pathname.startsWith(todoRoutes.list)) {
      if (pathname.startsWith(todoRoutes.create)) return 'New task';
      if (pathname.match(/^\/todos\/[^/]+\/edit$/)) return 'Edit task';
      if (pathname.match(/^\/todos\/[^/]+$/)) return 'Task detail';
      return 'Tasks';
    }

    if (pathname.startsWith(medicationRoutes.list)) {
      return 'Medications';
    }

    if (pathname.startsWith(vitalRoutes.list)) {
      return 'Vitals';
    }

    if (pathname.startsWith(authRoutes.settings)) {
      return 'Account settings';
    }

    return 'Dashboard';
  }, [pathname]);

  const isDashboard = pathname === authRoutes.dashboard || pathname === '/';

  const handleSignOut = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Session may already be gone.
    } finally {
      toast.success('You have been signed out.');
      router.replace(user?.isAdmin ? authRoutes.adminLogin : authRoutes.userLogin);
    }
  };

  if (!isResolvingSession && !isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#f3eee8]">
      <div className="flex min-h-screen">
        {!hideNavigation ? <aside className="hidden h-screen w-[280px] shrink-0 flex-col border-r border-[#E8E0D8] bg-white lg:sticky lg:top-0 lg:flex lg:self-start lg:overflow-y-auto">
          <div className="border-b border-[#E8E0D8] px-5 py-6">
            <BrandLogo href={authRoutes.dashboard} ariaLabel="Welluna home" priority imageClassName="w-[188px]" />
          </div>

          <div className="mt-6 pb-6">
            <SidebarNav
              items={user?.isAdmin
                ? [...navItems, { href: '/admin/dashboard', label: 'Admin', hint: 'Administration dashboard', section: 'Manage' }]
                : navItems}
            />
          </div>
        </aside> : null}

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#e8e0d8] bg-white px-4 py-3 sm:px-6 lg:min-h-[58px] lg:px-8">
            {isAdminArea ? (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-4 py-2 text-sm font-semibold text-[#4A7A5C] transition hover:border-[#7BAE8A]/60 hover:bg-[#EBF4EE]"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 16l4-4-4-4" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M18 12H9" />
                  </svg>
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4">
                <div className="flex items-center gap-2">
                  {!hideNavigation ? (
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(true)}
                      className="inline-flex h-10 w-10 items-center justify-center border border-[#E8E0D8] bg-white text-[#4A7A5C] transition hover:bg-[#EBF4EE] lg:hidden"
                      aria-label="Open menu"
                      aria-expanded={mobileMenuOpen}
                    >
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                        <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                      </svg>
                    </button>
                  ) : null}
                  <HeaderProfileDropdown />
                  <Link
                    href={profileRoutes.create}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E0D8] bg-[#F3EEE8] text-[#4A7A5C] transition hover:border-[#7BAE8A]/60 hover:bg-[#EBF4EE]"
                    aria-label="Add new profile"
                    title="Add new profile"
                  >
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                    </svg>
                  </Link>
                </div>

                <div aria-hidden />

                <div className="flex items-center justify-end gap-2 lg:hidden">
                  <HeaderSearchToggle />
                  <Link
                    href={qrRoutes.list}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#F2A97E]/45 bg-[#FDF3EC] text-[#C47A3A] transition hover:bg-[#F9E8DB]"
                    aria-label="Open emergency QR card"
                    title="Emergency QR card"
                  >
                    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <rect x="5" y="3" width="14" height="18" rx="2" />
                      <path d="M8 8h3v3H8zM13 8h3M13 12h3M8 16h8" />
                    </svg>
                  </Link>
                </div>

                <div className="hidden items-center justify-end gap-3 lg:flex">
                  <HeaderSearchToggle />
                  <Link
                    href={qrRoutes.list}
                    className="inline-flex items-center gap-2 rounded-full border border-[#F2A97E]/45 bg-[#FDF3EC] px-4 py-2 text-sm font-semibold text-[#C47A3A] transition hover:bg-[#F9E8DB]"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <rect x="5" y="3" width="14" height="18" rx="2" />
                      <path d="M8 8h3v3H8zM13 8h3M13 12h3M8 16h8" />
                    </svg>
                    Emergency Card
                  </Link>
                  <Link
                    href={authRoutes.settings}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E0D8] bg-[#F3EEE8] text-[#4A7A5C] transition hover:border-[#7BAE8A]/60 hover:bg-[#EBF4EE]"
                    aria-label="Open settings"
                    title="Settings"
                  >
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .98l-.03.08A2 2 0 0 1 12.1 22h-.2a2 2 0 0 1-1.87-1.54l-.03-.08a1.7 1.7 0 0 0-1-.98 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.98-1l-.08-.03A2 2 0 0 1 2 12.1v-.2a2 2 0 0 1 1.54-1.87l.08-.03a1.7 1.7 0 0 0 .98-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.98l.03-.08A2 2 0 0 1 11.9 2h.2a2 2 0 0 1 1.87 1.54l.03.08a1.7 1.7 0 0 0 1 .98 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.2.43.55.78.98 1l.08.03A2 2 0 0 1 22 11.9v.2a2 2 0 0 1-1.54 1.87l-.08.03a1.7 1.7 0 0 0-.98 1Z"
                      />
                    </svg>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E0D8] bg-[#F3EEE8] text-[#4A7A5C] transition hover:border-[#7BAE8A]/60 hover:bg-[#EBF4EE]"
                    aria-label="Sign out"
                    title="Sign out"
                  >
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 16l4-4-4-4" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M18 12H9" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </header>

          <main
            className={clsx(
              'flex-1 px-4 py-6 pb-6 sm:px-6 lg:px-6',
              authStatus === 'loading' && !isAuthenticated ? 'opacity-80' : '',
            )}
          >
            <div className="mx-auto flex w-[95%] max-w-none flex-col gap-6 [&>*]:w-full [&>*]:max-w-none">
              {isResolvingSession ? (
                <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
                  Checking your secure session...
                </section>
              ) : (
                <>
                  {!isDashboard ? (
                    <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
                      {pageTitle}
                    </h1>
                  ) : null}
                  {children}
                </>
              )}
            </div>
          </main>
        </div>
      </div>

      {!hideNavigation ? (
        <MobileNav
          items={user?.isAdmin
            ? [...navItems, { href: '/admin/dashboard', label: 'Admin', hint: 'Administration dashboard', section: 'Manage' }]
            : navItems}
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onSignOut={handleSignOut}
        />
      ) : null}
      {isAuthenticated ? <SessionTimeoutController /> : null}
    </div>
  );
}
