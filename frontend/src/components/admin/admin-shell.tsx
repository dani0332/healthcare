'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef } from 'react';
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
  { label: 'Admins', href: adminRoutes.admins, anyOf: ['admins.read'] },
  { label: 'Roles', href: adminRoutes.roles, anyOf: ['roles.read'] },
  { label: 'Settings', href: adminRoutes.settings, anyOf: ['settings.read'] },
  { label: 'Feature flags', href: adminRoutes.featureFlags, anyOf: ['feature_flags.read'] },
  { label: 'Plans', href: adminRoutes.plans, anyOf: ['subscriptions.read'] },
  { label: 'Content', href: adminRoutes.content, anyOf: ['content.read'] },
  { label: 'Catalogs', href: adminRoutes.catalogs, anyOf: ['catalogs.read'] },
  { label: 'Audit log', href: adminRoutes.audit, anyOf: ['audit.read'] },
];

function LoadingScreen({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 text-[#1A2E22]">
      <div className="rounded-lg border border-[#E8E0D8] bg-white px-6 py-5 text-sm font-semibold text-[#5C6D5F] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        {message}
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

  const { isLoading, isFetching, isError } = useAdminMeQuery(undefined, { skip: Boolean(admin) });
  const [logout, logoutState] = useAdminLogoutMutation();

  const isResolving = !initialized || (!admin && (isLoading || isFetching));

  useEffect(() => onAdminSessionExpired(() => router.replace(adminRoutes.login)), [router]);

  useEffect(() => {
    if (isResolving) return;

    if (!admin) {
      router.replace(`${adminRoutes.login}?returnTo=${encodeURIComponent(pathname)}`);
      return;
    }

    // The server enforces this too; redirecting here just avoids rendering a page whose
    // every request would 403.
    if (requiredPermission && !admin.permissions.includes(requiredPermission)) {
      toast.error('You do not have access to that section.');
      router.replace(adminRoutes.dashboard);
    }
  }, [admin, isResolving, pathname, requiredPermission, router]);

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

  if (requiredPermission && !admin.permissions.includes(requiredPermission)) {
    return <LoadingScreen message="Checking permissions..." />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.anyOf.some((permission) => admin.permissions.includes(permission)));

  return (
    <div className="min-h-screen bg-white text-[#1E2E28]">
      <header className="border-b border-[#E8E0D8] bg-white">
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
              onClick={() => {
                void logout()
                  .unwrap()
                  .catch(() => undefined)
                  .finally(() => router.replace(adminRoutes.login));
              }}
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
