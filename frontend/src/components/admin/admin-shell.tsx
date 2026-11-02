'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { toast } from 'sonner';
import { adminRoutes } from '@/lib/routes';
import { useAdminLogoutMutation, useAdminMeQuery } from '@/store/api/adminAuthApi';
import { onAdminSessionExpired } from '@/store/api/admin-base-query';
import { useAppSelector } from '@/store/hooks';
import { selectAdminInitialized, selectAdminSession } from '@/store/slices/adminAuthSlice';
import { ADMIN_WIDE_CONTENT_CLASS } from './admin-ui';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

type NavItem = {
  label: string;
  href: string;
  /** Shown only when the admin holds at least one of these. */
  anyOf: string[];
};

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: adminRoutes.dashboard, anyOf: ['platform.dashboard.view'] },
  { label: 'Users', href: adminRoutes.users, anyOf: ['users.read'] },
  { label: 'Waitlist', href: adminRoutes.waitlist, anyOf: ['waitlist.read'] },
  { label: 'Messages', href: adminRoutes.messages, anyOf: ['messages.read'] },
  { label: 'Admins', href: adminRoutes.admins, anyOf: ['admins.read'] },
  { label: 'Roles', href: adminRoutes.roles, anyOf: ['roles.read'] },
  { label: 'Settings', href: adminRoutes.settings, anyOf: ['settings.read'] },
  { label: 'Feature flags', href: adminRoutes.featureFlags, anyOf: ['feature_flags.read'] },
  { label: 'Plans', href: adminRoutes.plans, anyOf: ['subscriptions.read'] },
  { label: 'Content', href: adminRoutes.content, anyOf: ['content.read'] },
  { label: 'Email templates', href: adminRoutes.emailTemplates, anyOf: ['email_templates.read'] },
  { label: 'Catalogs', href: adminRoutes.catalogs, anyOf: ['catalogs.read'] },
  { label: 'Audit log', href: adminRoutes.audit, anyOf: ['audit.read'] },
];

/** The first nav entry this admin can actually open, or null if they can open none. */
function firstReachableHref(permissions: string[]) {
  return NAV_ITEMS.find((item) => item.anyOf.some((permission) => permissions.includes(permission)))?.href ?? null;
}

function LoadingScreen({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 text-[#1A2E22]">
      <div className="rounded-lg border border-[#DDE7E1] bg-white px-6 py-5 text-sm font-semibold text-[#5C6D5F] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        {message}
      </div>
    </main>
  );
}

/**
 * Shown when the admin is signed in but cannot open this section.
 *
 * This used to be a permanent "Checking permissions..." spinner: the effect below redirected
 * to the dashboard, and an admin without `platform.dashboard.view` landed on a page that
 * redirected to itself. Signed in, nothing rendered, no way out — indistinguishable from a
 * broken account. A dead end needs a door, so this names the problem and offers every exit
 * the admin actually has.
 */
function NoAccessScreen({
  fallbackHref,
  onSignOut,
  signingOut,
}: {
  fallbackHref: string | null;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 py-12 text-[#1A2E22]">
      <div className="w-full max-w-md rounded-2xl border border-[#DDE7E1] bg-white p-7 text-center shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c45c4a]">Welluna Admin</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          You do not have access to that section
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
          {fallbackHref
            ? 'Your role does not include this part of the console. Another Super Admin can grant it from Admin accounts.'
            : 'Your account is signed in but no sections are assigned to your role yet. Ask a Super Admin to assign you a role.'}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          {fallbackHref ? (
            <Link
              href={fallbackHref}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D6D2D]"
            >
              Go to the first section you can open
            </Link>
          ) : null}
          <button
            type="button"
            disabled={signingOut}
            onClick={onSignOut}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </div>
    </main>
  );
}

/**
 * Gates the admin console and renders its chrome.
 *
 * Hydrates the session from `/admin/auth/me` rather than trusting the cookie's presence,
 * because the cookie says nothing about which permissions the admin currently holds — and
 * roles can change between page loads.
 */
export function AdminShell({ children, requiredPermission }: { children: React.ReactNode; requiredPermission?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const activeNavRef = useRef<HTMLAnchorElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const admin = useAppSelector(selectAdminSession);
  const initialized = useAppSelector(selectAdminInitialized);

  // Deliberately not skipped once a session is in Redux. Staying subscribed is what lets a
  // role change made elsewhere reach this tab: the access mutations invalidate `AdminSession`
  // and this refetches. A background refetch cannot flash the loading screen, because
  // `isResolving` only consults the query while `admin` is still null.
  const { isLoading, isFetching, isError } = useAdminMeQuery();
  const [logout, logoutState] = useAdminLogoutMutation();

  const isResolving = !initialized || (!admin && (isLoading || isFetching));

  const signOut = useCallback(() => {
    void logout()
      .unwrap()
      .catch(() => undefined)
      .finally(() => router.replace(adminRoutes.login));
  }, [logout, router]);

  useEffect(() => onAdminSessionExpired(() => router.replace(adminRoutes.login)), [router]);

  const permissions = admin?.permissions;
  const hasRequiredPermission = !requiredPermission || Boolean(permissions?.includes(requiredPermission));
  const fallbackHref = permissions ? firstReachableHref(permissions) : null;

  useEffect(() => {
    if (isResolving) return;

    if (!admin) {
      router.replace(`${adminRoutes.login}?returnTo=${encodeURIComponent(pathname)}`);
      return;
    }

    if (hasRequiredPermission) return;

    // The server enforces this too; redirecting here just avoids rendering a page whose
    // every request would 403. Only redirect somewhere the admin can actually open — sending
    // them to the dashboard they also lack is what produced the permanent spinner.
    if (fallbackHref && fallbackHref !== pathname) {
      toast.error('You do not have access to that section.');
      router.replace(fallbackHref);
    }
  }, [admin, fallbackHref, hasRequiredPermission, isResolving, pathname, router]);

  useIsomorphicLayoutEffect(() => {
    if (!admin) return;

    const pendingScrollLeft = window.sessionStorage.getItem('admin-nav-scroll-left');
    if (pendingScrollLeft !== null) {
      window.sessionStorage.removeItem('admin-nav-scroll-left');
      navRef.current?.scrollTo({ left: Number(pendingScrollLeft), behavior: 'auto' });
      return;
    }

    const nav = navRef.current;
    const activeTab = activeNavRef.current;
    if (!nav || !activeTab) return;

    const navRect = nav.getBoundingClientRect();
    const activeRect = activeTab.getBoundingClientRect();
    const isVisible = activeRect.left >= navRect.left && activeRect.right <= navRect.right;
    if (isVisible) return;

    const targetLeft = nav.scrollLeft + activeRect.left - navRect.left - (nav.clientWidth - activeRect.width) / 2;
    const maxScrollLeft = nav.scrollWidth - nav.clientWidth;

    nav.scrollTo({
      left: Math.max(0, Math.min(targetLeft, maxScrollLeft)),
      behavior: 'smooth',
    });
  }, [admin]);

  if (isResolving) {
    return <LoadingScreen message="Loading admin console..." />;
  }

  if (!admin || isError) {
    return <LoadingScreen message="Redirecting to sign in..." />;
  }

  if (!hasRequiredPermission) {
    // Reached either because there is nowhere to redirect to, or because the redirect above
    // is still in flight. Both cases render something the admin can act on.
    return <NoAccessScreen fallbackHref={fallbackHref} onSignOut={signOut} signingOut={logoutState.isLoading} />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.anyOf.some((permission) => admin.permissions.includes(permission)));

  return (
    <div className="min-h-screen bg-white text-[#1E2E28]">
      <header className="border-b border-[#DDE7E1] bg-white">
        <div className={`${ADMIN_WIDE_CONTENT_CLASS} flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4`}>
          <div className="flex items-center gap-3">
            <Link href={adminRoutes.dashboard} className="text-xs font-bold uppercase tracking-[0.2em] text-[#315C42]">
              Welluna Admin
            </Link>
            {admin.isSuperAdmin ? (
              <span className="rounded-full border border-[#D7E9DE] bg-[#F3F9F5] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#315C42]">
                Super Admin
              </span>
            ) : null}
          </div>

          <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
            <div className="text-left sm:text-right">
              <p className="text-sm font-medium text-[#1A2E22]">{admin.fullName}</p>
              <p className="text-xs text-[#8A9A8D]">{admin.roles.map((role) => role.name).join(', ') || 'No role'}</p>
            </div>
            <button
              type="button"
              disabled={logoutState.isLoading}
              onClick={signOut}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7] focus:outline-none focus:ring-2 focus:ring-[#108135]/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {logoutState.isLoading ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>

        <nav
          ref={navRef}
          aria-label="Admin navigation"
          className={`${ADMIN_WIDE_CONTENT_CLASS} overflow-x-auto pb-2 mt-5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        >
          <ul className="flex min-w-max flex-nowrap gap-1.5">
            {visibleNav.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    ref={isActive ? activeNavRef : undefined}
                    onClick={() => {
                      const nav = navRef.current;
                      if (nav && item.href !== pathname) window.sessionStorage.setItem('admin-nav-scroll-left', String(nav.scrollLeft));
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex min-h-9 items-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      isActive ? 'bg-[#EBF4EE] text-[#315C42]' : 'text-[#5C6D5F] hover:bg-[#F6FAF7]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      {children}
    </div>
  );
}
