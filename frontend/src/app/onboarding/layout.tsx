import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { authRoutes } from '@/lib/routes';
import { hasAuthCookie } from '@/lib/session';

type OnboardingLayoutProps = {
  children: ReactNode;
};

export default async function OnboardingLayout({ children }: OnboardingLayoutProps) {
  const cookieStore = await cookies();

  if (!hasAuthCookie(cookieStore)) {
    redirect(`${authRoutes.userLogin}?returnTo=dashboard`);
  }

  return children;
}
