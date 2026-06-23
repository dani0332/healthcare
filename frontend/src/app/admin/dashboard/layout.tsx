import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hasAuthCookie } from '@/lib/session';
import { authRoutes } from '@/lib/routes';
import { ProtectedShell } from '@/components/layout/protected-shell';
import type { RootLayoutProps } from '@/types/layout';

export default async function AdminDashboardLayout({ children }: RootLayoutProps) {
  const cookieStore = await cookies();

  if (!hasAuthCookie(cookieStore)) {
    redirect(`${authRoutes.adminLogin}?returnTo=adminDashboard`);
  }

  return <ProtectedShell hideNavigation>{children}</ProtectedShell>;
}
