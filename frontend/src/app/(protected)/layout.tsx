import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { hasAuthCookie } from '@/lib/session';
import { authRoutes } from '@/lib/routes';
import { ProtectedShell } from '@/components/layout/protected-shell';

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();

  if (!hasAuthCookie(cookieStore)) {
    redirect(`${authRoutes.userLogin}?returnTo=dashboard`);
  }

  return <ProtectedShell>{children}</ProtectedShell>;
}
