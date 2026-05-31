import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hasAuthCookie } from '@/lib/session';
import { authRoutes } from '@/lib/routes';
import { ProtectedShell } from '@/components/layout/protected-shell';
import type { ProtectedShellProps } from '@/types/layout';

export default async function ProtectedLayout({ children }: ProtectedShellProps) {
  const cookieStore = await cookies();

  if (!hasAuthCookie(cookieStore)) {
    redirect(`${authRoutes.userLogin}?returnTo=dashboard`);
  }

  return <ProtectedShell>{children}</ProtectedShell>;
}
