import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminRoutes } from '@/lib/routes';
import { hasAdminAuthCookie } from '@/lib/session';
import type { RootLayoutProps } from '@/types/layout';

/**
 * A cheap server-side bounce for requests with no admin cookie at all, so an unauthenticated
 * visitor never downloads the console bundle. `AdminShell` does the real check on the client,
 * because the cookie's presence says nothing about which permissions are still granted.
 *
 * No longer wraps `ProtectedShell` — that is the end-user application chrome, and the admin
 * console has its own.
 */
export default async function AdminDashboardLayout({ children }: RootLayoutProps) {
  const cookieStore = await cookies();

  if (!hasAdminAuthCookie(cookieStore)) {
    redirect(`${adminRoutes.login}?returnTo=${encodeURIComponent(adminRoutes.dashboard)}`);
  }

  return <>{children}</>;
}
