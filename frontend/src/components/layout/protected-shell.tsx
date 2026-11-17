'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import clsx from 'clsx';
import { resetIdentity, trackEvent } from '@/lib/analytics';
import { NotificationsMenu } from './notifications-menu';
import { useMeQuery, useLogoutMutation } from '@/store/api/authApi';
import { useGetUnreadMessageCountQuery } from '@/store/api/messagesApi';
import { markManualLogoutStarted } from '@/store/api/axios-base-query';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import { selectAuthInitialized, selectAuthStatus, selectAuthUser, selectIsAuthenticated } from '@/store/slices/authSlice';
import type { ProtectedShellProps, NavItem } from '@/types/layout';
import {
  appointmentRoutes,
  askRoutes,
  authRoutes,
  billRoutes,
  caregiverGuideRoutes,
  circleRoutes,
  checkinRoutes,
  checkoutRoutes,
  contactRoutes,
  documentRoutes,
  medicationRoutes,
  messageRoutes,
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
import { SupportModalProvider } from './support-modal-context';
import { BackToDashboard } from '@/components/shared/back-to-dashboard';
import { PaymentRequiredGate } from '@/components/subscription/payment-required-gate';
import { useGetCurrentSubscriptionQuery } from '@/store/api/subscriptionApi';
import { BrandLogo } from './brand-logo';
import { HeaderSearchToggle, SearchBar } from '@/components/search/search-bar';
import { HeaderProfileDropdown } from './header-profile-dropdown';
import { SupportContactModal } from './support-contact-modal';
import { TrialCountdownBanner } from './trial-countdown-banner';
import { useAccountRole } from '@/lib/use-account-role';

const navItems: NavItem[] = [
  { href: authRoutes.dashboard, label: 'Dashboard', hint: 'Security and account overview' },
  { href: profileRoutes.list, label: 'Care Profiles', hint: 'People, health details, and photos' },
  { href: vitalRoutes.list, label: 'Health Vitals', hint: 'Trends, readings, and recent entries', section: 'Daily Care' },
  { href: medicationRoutes.list, label: 'Medications', hint: 'Prescriptions and refill planning', section: 'Daily Care' },
  { href: appointmentRoutes.list, label: 'Appointments', hint: 'Visits, timing, and care notes', section: 'Daily Care' },
  { href: todoRoutes.list, label: 'Care Tasks', hint: 'To-dos, ownership, and follow-up', section: 'Daily Care' },
  { href: symptomRoutes.list, label: 'Symptoms', hint: 'Symptoms, severity, notes, and photos', section: 'Daily Care' },
  { href: circleRoutes.list, label: 'Care Circle', hint: 'Invites, shared access, and roles', section: 'Caregivers' },
  { href: checkinRoutes.list, label: 'Caregiver Check-in', hint: 'Mood, sleep, appetite, and medication notes', section: 'Caregivers' },
  { href: authRoutes.inviteCaregiver, label: 'Invite Caregiver', hint: 'Invite caregivers to your care circle', section: 'Caregivers' },
  { href: caregiverGuideRoutes.list, label: 'Caregiver Guide', hint: 'Caregiver checklist and resources', section: 'Caregivers' },
  { href: preventiveCareRoutes.list, label: 'Preventive Care', hint: 'Screenings and due reminders' },
  { href: documentRoutes.list, label: 'Documents', hint: 'Private records and uploads', section: 'Settings' },
  { href: billRoutes.list, label: 'Bills', hint: 'Premiums, utilities, and care expenses', section: 'Settings' },
  { href: contactRoutes.list, label: 'Contacts', hint: 'Providers, legal contacts, and helpers', section: 'Settings' },
  { href: authRoutes.settings, label: 'Settings', hint: 'Account, notifications, and preferences', section: 'Settings' },
];

/**
 * Routes that stay open when the account is behind the paywall.
 *
 * Checkout is how somebody pays; settings is how they manage or close the account; onboarding
 * runs before a subscription exists. Everything else is gated.
 */
const ALWAYS_REACHABLE = ['/checkout', '/settings', '/onboarding'];

export function ProtectedShell({ children, hideNavigation = false }: ProtectedShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  // Memoised: a fresh object each render would re-render every consumer of the context.
  const supportModal = useMemo(() => ({ openSupportModal: () => setSupportModalOpen(true) }), []);
  const [sessionExpiredRedirecting, setSessionExpiredRedirecting] = useState(false);
  const sessionExpiredHandledRef = useRef(false);
  const manualLogoutHandledRef = useRef(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const authInitialized = useAppSelector(selectAuthInitialized);
  const authStatus = useAppSelector(selectAuthStatus);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  // Skipped for admins, who have no customer subscription of their own.
  const { data: subscription } = useGetCurrentSubscriptionQuery(undefined, {
    skip: !isAuthenticated || user?.isAdmin === true,
  });
  const requiresPayment = subscription?.requires_payment === true;
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const shouldHydrateSession = !authInitialized || !isAuthenticated;
  const { isLoading: isMeLoading, isFetching: isMeFetching } = useMeQuery(undefined, {
    skip: !shouldHydrateSession,
  });
  const [logout] = useLogoutMutation();
  const isResolvingSession = !authInitialized || (!isAuthenticated && (authStatus === 'loading' || isMeLoading || isMeFetching));
  const isAdminArea = pathname.startsWith('/admin');

  // Skipped until the session is real, so a signed-out visitor never fires an authenticated
  // request from the shell. Polled slowly: it is a badge, not a notification.
  const { data: unreadData } = useGetUnreadMessageCountQuery(undefined, {
    skip: !isAuthenticated || isAdminArea,
    pollingInterval: 60000,
  });
  const unreadMessages = unreadData?.count ?? 0;

  useEffect(() => {
    const handleSessionExpired = () => {
      if (sessionExpiredHandledRef.current) {
        return;
      }

      sessionExpiredHandledRef.current = true;
      setSessionExpiredRedirecting(true);
      toast.warning('Your session expired. Please sign in again.');
      const loginPath = pathname.startsWith('/admin') ? authRoutes.adminLogin : authRoutes.userLogin;
      router.replace(`${loginPath}?session=expired`);
    };

    window.addEventListener('welluna:auth-session-expired', handleSessionExpired);
    return () => window.removeEventListener('welluna:auth-session-expired', handleSessionExpired);
  }, [pathname, router]);

  useEffect(() => {
    if (sessionExpiredRedirecting) {
      return;
    }

    if (isResolvingSession) {
      return;
    }

    if (!isAuthenticated) {
      const loginPath = pathname.startsWith('/admin') ? authRoutes.adminLogin : authRoutes.userLogin;
      router.replace(loginPath);
      return;
    }

    if (!user?.isAdmin && !isOnboardingComplete(user)) {
      router.replace(resolveOnboardingResumePath(user));
    }
  }, [isAuthenticated, isResolvingSession, pathname, router, sessionExpiredRedirecting, user]);

  const pageTitle = useMemo(() => {
    if (pathname.startsWith('/admin/dashboard/audit')) return 'Platform Audit Log';
    if (pathname.startsWith('/admin/dashboard/users')) return 'User Management';
    if (pathname.startsWith('/admin/dashboard') || pathname === '/admin') return 'Admin Dashboard';
    if (pathname.startsWith('/audit-log')) return 'Audit Log';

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


    if (pathname.startsWith(messageRoutes.list)) {
      return 'Messages';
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
      return 'LunaTag™';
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
      return 'Care Tasks';
    }

    if (pathname.startsWith(medicationRoutes.list)) {
      return 'Medications';
    }

    if (pathname.startsWith(vitalRoutes.list)) {
      return 'Vitals';
    }

    if (pathname.startsWith(authRoutes.report)) {
      return 'Reports';
    }

    if (pathname.startsWith(authRoutes.settings)) {
      return 'Account settings';
    }

    return 'Dashboard';
  }, [pathname]);

  const isDashboard = pathname === authRoutes.dashboard || pathname === '/';
  const { isCaregiver } = useAccountRole();

  /**
   * Whether this page gets a "Back to dashboard" link at its foot.
   *
   * Rendered here rather than pasted onto each page: the handful that had one had drifted
   * into different spacing and wording, and the rest left the sidebar as the only way out,
   * which on a phone is behind a menu.
   *
   * Top-level sections only. A detail or edit page already links back to its own list, and
   * two back links pointing at different places is worse than one. Checkout is excluded
   * because wandering off mid-payment is not a thing to invite.
   */
  const showBackToDashboard = useMemo(() => {
    if (isDashboard) return false;
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length !== 1) return false;
    return !['checkout', 'onboarding'].includes(segments[0]);
  }, [isDashboard, pathname]);
  const todoListOrEditPath = pathname === todoRoutes.list || /^\/todos\/[^/]+\/edit$/.test(pathname);
  const usesLockedPageHeading = pathname === caregiverGuideRoutes.list || pathname === todoRoutes.create || (pathname.startsWith(todoRoutes.list) && !todoListOrEditPath) || pathname.startsWith(appointmentRoutes.list) || pathname.startsWith(profileRoutes.list) || pathname.match(/^\/profiles\/[^/]+$/) !== null || pathname.startsWith(medicationRoutes.list) || pathname.startsWith(checkinRoutes.list) || pathname.startsWith(documentRoutes.list) || pathname.startsWith(vitalRoutes.list) || pathname.startsWith(billRoutes.list) || pathname.startsWith(authRoutes.inviteCaregiver) || pathname.startsWith(contactRoutes.list) || pathname.startsWith(qrRoutes.list) || pathname.startsWith(authRoutes.settings) || pathname.startsWith(authRoutes.report) || pathname.startsWith(symptomRoutes.list) || pathname.startsWith(circleRoutes.list) || pathname.startsWith(messageRoutes.list) || pathname.startsWith(preventiveCareRoutes.list);

  const handleSignOut = async () => {
    if (manualLogoutHandledRef.current) {
      return;
    }

    manualLogoutHandledRef.current = true;
    markManualLogoutStarted();
    toast.dismiss();

    try {
      await logout().unwrap();
    } catch {
      // Session may already be gone.
    } finally {
      trackEvent('signed_out');
      // Forget this browser, so the next person signing in on a shared device is not
      // attributed to the one who just left.
      resetIdentity();
      toast.success('You have been signed out.', { id: 'manual-sign-out' });
      router.replace(user?.isAdmin ? authRoutes.adminLogin : authRoutes.userLogin);
    }
  };

  if (sessionExpiredRedirecting || (!isResolvingSession && !isAuthenticated)) {
    return null;
  }

  /**
   * The paywall, when the account has no active subscription.
   *
   * The server decides this — `requires_payment` — rather than the browser inspecting dates
   * and statuses, so the gate is not something a client can reason its way past.
   *
   * Checkout, Settings and the admin console stay reachable: somebody has to be able to pay,
   * to manage or close the account, and an operator has to be able to get in regardless.
   * A paywall with no exit is not a paywall, it is a trap.
   */
  if (requiresPayment && !isAdminArea && !ALWAYS_REACHABLE.some((route) => pathname.startsWith(route))) {
    return <PaymentRequiredGate />;
  }

  return (
    <SupportModalProvider value={supportModal}>
    <div className="min-h-screen bg-white">
      <div className="flex min-h-screen">
        {!hideNavigation ? <aside className="welluna-card-scrollbar welluna-sidebar-scrollbar hidden h-screen w-[280px] shrink-0 flex-col border-r border-[#DDE7E1] bg-white lg:sticky lg:top-0 lg:flex lg:self-start lg:overflow-y-auto">
          <div className="flex justify-center border-b border-[#DDE7E1] px-5 py-5">
            <BrandLogo href={authRoutes.dashboard} ariaLabel="Welluna home" priority imageClassName="w-[164px]" />
          </div>

          {!isAdminArea ? (
            <div className="border-b border-[#DDE7E1] px-5 py-4">
              <HeaderProfileDropdown placement="sidebar" />
            </div>
          ) : null}

          <div className="mt-4 pb-6">
            <SidebarNav
              items={user?.isAdmin
                ? [...navItems, { href: '/admin/dashboard', label: 'Admin', hint: 'Administration dashboard', section: 'Settings' }]
                : navItems}
              onSignOut={handleSignOut}
            />
          </div>

          <div className="mt-auto shrink-0 px-5 pb-5 pt-8">
            <div className="rounded-xl border border-[#DCE8E0] bg-[#FBFDFC] px-5 py-6 text-center">
              <img
                src="/images/dashboard/contact_support.svg"
                alt=""
                aria-hidden="true"
                className="mx-auto h-10 w-10"
              />
              <h2 className="mt-4 text-[22px] font-semibold leading-tight text-[#13251D]">Need Help?</h2>
              <p className="mt-3 text-[18px] leading-7 text-[#20362C]">Talk to our<br />support team.</p>
              <button
                type="button"
                onClick={() => setSupportModalOpen(true)}
                className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-lg border border-[#108135] px-4 text-[16px] font-semibold text-[#108135] transition hover:bg-[#EAF5ED]"
              >
                Contact Support
              </button>
            </div>
          </div>
        </aside> : null}

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-[#DDE7E1] bg-white px-4 py-4 sm:px-6 lg:min-h-[74px] lg:px-8">
            {isAdminArea ? (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 rounded-full border border-[#DDE7E1] bg-[#F5F8F6] px-4 py-2 text-sm font-semibold text-[#315C42] transition hover:border-[#3B6B4E]/60 hover:bg-[#EBF4EE]"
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
                <div className="flex min-w-0 items-center gap-2">
                  <div className="hidden w-[min(528px,42vw)] lg:block"><SearchBar /></div>
                  {!hideNavigation ? (
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(true)}
                      className="inline-flex h-10 w-10 items-center justify-center border border-[#DDE7E1] bg-white text-[#315C42] transition hover:bg-[#EBF4EE] lg:hidden"
                      aria-label="Open menu"
                      aria-expanded={mobileMenuOpen}
                    >
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                        <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                      </svg>
                    </button>
                  ) : null}
                  {!isDashboard && !isCaregiver ? <Link
                    href={profileRoutes.create}
                    className="hidden h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#1A2E22] shadow-sm shadow-[#1A2E22]/[0.02] transition hover:border-[#D7E5DA] hover:bg-white sm:inline-flex lg:hidden"
                    aria-label="Add new profile"
                    title="Add new profile"
                  >
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                    </svg>
                  </Link> : null}
                </div>

                <div aria-hidden />

                <div className="flex items-center justify-end gap-2 lg:hidden">
                  <HeaderSearchToggle />
                  <HeaderProfileDropdown />
                  <Link
                    href={qrRoutes.list}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#3B6B4E]/45 bg-[#EBF4EE] text-[#315C42] transition hover:bg-[#DDEFE4]"
                    aria-label="Open LunaTag™"
                    title="LunaTag™"
                  >
                    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <rect x="5" y="3" width="14" height="18" rx="2" />
                      <path d="M8 8h3v3H8zM13 8h3M13 12h3M8 16h8" />
                      <path d="m16.5 14.5 1.5 1.5 3-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                </div>

                <div className="hidden items-center justify-end gap-6 lg:flex">
                  <Link
                    href={qrRoutes.list}
                    className="inline-flex h-12 items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 text-base font-medium text-[14px] text-[#6F8178] shadow-sm shadow-[#1A2E22]/[0.02] transition hover:border-[#D7E5DA] hover:bg-white hover:text-[#315C42]"
                  >
                    <svg className="h-5 w-5 shrink-0 text-[#3B8A61]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <rect x="5" y="3" width="14" height="18" rx="2" />
                      <path d="M8 8h3v3H8zM13 8h3M13 12h3M8 16h8" />
                      <path d="m16.5 14.5 1.5 1.5 3-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Luna Tag
                  </Link>
                  <Link
                    href={messageRoutes.list}
                    className="relative inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#1A2E22] shadow-sm shadow-[#1A2E22]/[0.02] transition hover:border-[#D7E5DA] hover:bg-white"
                    aria-label={unreadMessages > 0 ? `Open messages, ${unreadMessages} unread` : 'Open messages'}
                    title="Messages"
                  >
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.5a2.5 2.5 0 0 1-1-2Z" strokeLinejoin="round" />
                      <path d="M8 8h8M8 11h5" strokeLinecap="round" />
                    </svg>
                    {unreadMessages > 0 ? (
                      <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[#108135] px-1.5 text-[10px] font-bold text-white">
                        {unreadMessages > 99 ? '99+' : unreadMessages}
                      </span>
                    ) : null}
                  </Link>
                  <NotificationsMenu profileId={activeProfileId ?? null} />
                  
                </div>
              </div>
            )}
          </header>

          {!isAdminArea && isAuthenticated ? <TrialCountdownBanner /> : null}

          <main
            className={clsx(
              'min-w-0 flex-1 bg-white px-4 py-6 pb-6 sm:px-6 lg:px-6',
              authStatus === 'loading' && !isAuthenticated ? 'opacity-80' : '',
            )}
          >
            <div className="flex w-full max-w-none flex-col gap-6 [&>*]:w-full [&>*]:max-w-none">
              {isResolvingSession ? (
                <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 text-sm text-[#5C6D5F] sm:p-6">
                  Checking your secure session...
                </section>
              ) : (
                <>
                  {!isDashboard && !usesLockedPageHeading ? (
                    <h1 className="page-title">
                      {pageTitle}
                    </h1>
                  ) : null}
                  {children}
                  {showBackToDashboard ? <BackToDashboard /> : null}
                </>
              )}
            </div>
          </main>
        </div>
      </div>

      {!hideNavigation ? (
        <MobileNav
          items={user?.isAdmin
            ? [...navItems, { href: '/admin/dashboard', label: 'Admin', hint: 'Administration dashboard', section: 'Settings' }]
            : navItems}
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onSignOut={handleSignOut}
        />
      ) : null}
      {isAuthenticated ? <SessionTimeoutController /> : null}
      <SupportContactModal
        open={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
        name={user?.fullName ?? ''}
        email={user?.email ?? ''}
      />
    </div>
    </SupportModalProvider>
  );
}
