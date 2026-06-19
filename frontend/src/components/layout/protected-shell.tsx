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
  auditRoutes,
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
import { ProfileSwitcher } from './profile-switcher';
import { SidebarNav } from './sidebar-nav';
import { MobileNav } from './mobile-nav';
import { SessionTimeoutController } from './session-timeout-controller';
import { BrandLogo } from './brand-logo';
import { SearchBar } from '@/components/search/search-bar';

const navItems: NavItem[] = [
  { href: authRoutes.dashboard, label: 'Dashboard', hint: 'Security and account overview' },
  { href: '/search', label: 'Search', hint: 'Find care records across modules' },
  { href: profileRoutes.list, label: 'Profiles', hint: 'Care profiles and details' },
  { href: askRoutes.list, label: 'Ask AI', hint: 'Care questions with profile context' },
  { href: appointmentRoutes.list, label: 'Appointments', hint: 'Visits, timing, and care notes' },
  { href: billRoutes.list, label: 'Bills', hint: 'Premiums, utilities, and care expenses' },
  { href: careFeedRoutes.list, label: 'Care Feed', hint: 'Shared updates, notes, and replies' },
  { href: checkinRoutes.list, label: 'Daily check-in', hint: 'Mood, sleep, appetite, and medication notes' },
  { href: contactRoutes.list, label: 'Contacts', hint: 'Providers, legal contacts, and helpers' },
  { href: symptomRoutes.list, label: 'Symptoms', hint: 'Journal entries, severity, notes, and photos' },
  { href: preventiveCareRoutes.list, label: 'Preventive care', hint: 'Recurring screenings and due reminders' },
  { href: documentRoutes.list, label: 'Documents', hint: 'Private records and uploads' },
  { href: qrRoutes.list, label: 'QR card', hint: 'Emergency card preview and visibility' },
  { href: circleRoutes.list, label: 'Care circle', hint: 'Invites, shared access, and roles' },
  { href: caregiverGuideRoutes.list, label: 'Guide', hint: 'Caregiver checklist and resources' },
  { href: todoRoutes.list, label: 'Tasks', hint: 'To-dos, ownership, and follow-up' },
  { href: medicationRoutes.list, label: 'Medications', hint: 'Prescriptions and refill planning' },
  { href: vitalRoutes.list, label: 'Vitals', hint: 'Trends, readings, and recent entries' },
  { href: authRoutes.settings, label: 'Settings', hint: 'Profile and preferences' },
  { href: auditRoutes.list, label: 'Audit Log', hint: 'Account action history and HIPAA trail' },
];

export function ProtectedShell({ children }: ProtectedShellProps) {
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
      if (pathname.startsWith(appointmentRoutes.create)) return 'New appointment';
      if (pathname.match(/^\/appointments\/[^/]+\/edit$/)) return 'Edit appointment';
      if (pathname.match(/^\/appointments\/[^/]+$/)) return 'Appointment detail';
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
      if (pathname.startsWith(medicationRoutes.create)) return 'New medication';
      if (pathname.match(/^\/medications\/[^/]+\/edit$/)) return 'Edit medication';
      if (pathname.match(/^\/medications\/[^/]+$/)) return 'Medication detail';
      return 'Medications';
    }

    if (pathname.startsWith(vitalRoutes.list)) {
      return 'Vitals';
    }

    if (pathname.startsWith(authRoutes.settings)) {
      return 'Account settings';
    }

    if (pathname.startsWith(auditRoutes.list)) {
      return 'Audit Log';
    }

    return 'Dashboard';
  }, [pathname]);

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
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden h-screen w-[21rem] shrink-0 flex-col border-r border-[#e8e0d8] bg-white/70 px-6 py-6 backdrop-blur lg:sticky lg:top-0 lg:flex lg:self-start lg:overflow-y-auto">
          <BrandLogo href={authRoutes.dashboard} ariaLabel="Welluna home" priority imageClassName="w-[176px]" />

          <div className="mt-8">
            <SearchBar />
          </div>

          <div className="mt-6">
            {isResolvingSession ? (
              <div className="rounded-[1.35rem] border border-[#e8e0d8] bg-white/90 p-4 text-sm text-[#5c6d5f] shadow-[0_16px_30px_rgba(26,46,34,0.06)]">
                Restoring your secure session...
              </div>
            ) : (
              <ProfileSwitcher />
            )}
          </div>

          <div className="mt-8">
            <SidebarNav items={navItems} />
          </div>

          <div className="mt-auto pt-6">
            <div className="rounded-[1.35rem] border border-[#e8e0d8] bg-[#fbf8f4] p-4 text-sm leading-6 text-[#5c6d5f]">
            <p className="font-semibold text-[#1a2e22]">Session info</p>
            <p className="mt-1">
              Sessions are protected with HTTP-only cookies and automatically end after 30 minutes of inactivity.
            </p>
            </div>
          </div>
        </aside>

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#e8e0d8] bg-white/80 px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
                  {pageTitle}
                </h1>
              </div>

              <div className="hidden items-center gap-3 lg:flex">
                <div className="rounded-full bg-[#ebf4ee] px-3 py-1.5 text-sm font-semibold text-[#4a7a5c]">
                  {user?.emailVerified ? 'Verified' : 'Unverified'}
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
                >
                  Sign out
                </button>
              </div>
            </div>
          </header>

          <main
            className={clsx(
              'flex-1 px-4 py-6 pb-24 sm:px-6 sm:pb-24 lg:px-8 lg:pb-6',
              authStatus === 'loading' && !isAuthenticated ? 'opacity-80' : '',
            )}
          >
            <div className="flex w-full flex-col gap-6">
              <div className="lg:hidden">
                {isResolvingSession ? (
                  <div className="rounded-[1.35rem] border border-[#e8e0d8] bg-white/90 p-4 text-sm text-[#5c6d5f] shadow-[0_16px_30px_rgba(26,46,34,0.06)]">
                    Restoring your secure session...
                  </div>
                ) : (
                  <ProfileSwitcher />
                )}
              </div>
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

      <MobileNav items={navItems} onSignOut={handleSignOut} />
      {isAuthenticated ? <SessionTimeoutController /> : null}
    </div>
  );
}
