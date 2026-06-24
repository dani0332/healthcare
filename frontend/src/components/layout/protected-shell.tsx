'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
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
import { SearchBar } from '@/components/search/search-bar';
import { ProfileSwitcher } from './profile-switcher';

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
  { href: askRoutes.list, label: 'Ask AI', hint: 'Care questions with profile context', section: 'Wellness' },
  { href: circleRoutes.list, label: 'Care Circle', hint: 'Invites, shared access, and roles', section: 'Manage' },
  { href: contactRoutes.list, label: 'Contacts', hint: 'Providers, legal contacts, and helpers', section: 'Manage' },
  { href: billRoutes.list, label: 'Bills', hint: 'Premiums, utilities, and care expenses', section: 'Manage' },
  { href: authRoutes.settings, label: 'Settings', hint: 'Profile and preferences', section: 'Manage' },
];

export function ProtectedShell({ children, hideNavigation = false }: ProtectedShellProps) {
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
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const userFirstName = user?.fullName?.trim().split(/\s+/)[0] || user?.email?.split('@')[0] || 'Caregiver';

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
        {!hideNavigation ? <aside className="hidden h-screen w-[220px] shrink-0 flex-col border-r border-white/10 bg-[#1A2E22] lg:sticky lg:top-0 lg:flex lg:self-start lg:overflow-y-auto">
          <div className="border-b border-white/10 px-5 py-6">
            <BrandLogo href={authRoutes.dashboard} ariaLabel="Welluna home" priority imageClassName="w-[176px]" />
          </div>

          <div className="px-3 pt-7">
            <SearchBar />
          </div>

          <Link
            href={qrRoutes.list}
            className="mx-3 mt-4 flex items-center gap-3 rounded-xl border border-[#F2A97E]/45 bg-[#FDF3EC] px-3 py-3 text-[#C47A3A] transition hover:bg-[#F9E8DB]"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="5" y="3" width="14" height="18" rx="2" />
              <path d="M8 8h3v3H8zM13 8h3M13 12h3M8 16h8" />
            </svg>
            <span className="text-sm font-semibold">Emergency Card</span>
          </Link>

          <div className="mx-3 mt-2 border-t border-white/45" />

          <div className="mx-3 mt-3">
            <ProfileSwitcher />
          </div>

          <div className="mt-3">
            <SidebarNav
              items={user?.isAdmin
                ? [...navItems, { href: '/admin/dashboard', label: 'Admin', hint: 'Administration dashboard', section: 'Manage' }]
                : navItems}
            />
          </div>
        </aside> : null}

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#e8e0d8] bg-white px-4 py-3 sm:px-6 lg:min-h-[58px] lg:px-8">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
              <div>
                {!isDashboard ? (
                <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
                  {pageTitle}
                </h1>
                ) : null}
              </div>

              <p className="hidden text-sm text-[#5C6D5F] lg:block">{greeting}, {userFirstName}</p>

              <div className="hidden items-center justify-end gap-3 lg:flex">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#7BAE8A]/25 bg-[#EBF4EE] px-3 py-1.5 text-xs font-semibold text-[#4A7A5C]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7BAE8A]" />
                  HIPAA Secure
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-4 py-2 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#E8E0D8]"
                >
                  Sign out
                </button>
              </div>
            </div>
          </header>

          <main
            className={clsx(
              'flex-1 px-4 py-6 pb-24 sm:px-6 sm:pb-24 lg:px-6 lg:pb-6',
              authStatus === 'loading' && !isAuthenticated ? 'opacity-80' : '',
            )}
          >
            <div className="mx-auto flex w-[95%] max-w-none flex-col gap-6 [&>*]:w-full [&>*]:max-w-none">
              {isResolvingSession ? (
                <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
                  Checking your secure session...
                </section>
              ) : (
                children
              )}
            </div>
          </main>
        </div>
      </div>

      {!hideNavigation ? <MobileNav items={navItems.slice(0, 7)} onSignOut={handleSignOut} /> : null}
      {isAuthenticated ? <SessionTimeoutController /> : null}
    </div>
  );
}
