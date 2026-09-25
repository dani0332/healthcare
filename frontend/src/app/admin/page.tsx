import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminLoginClient } from '@/components/admin/admin-login-client';
import { BrandLogo } from '@/components/layout/brand-logo';
import { adminRoutes } from '@/lib/routes';
import { hasAdminAuthCookie } from '@/lib/session';
import { readSearchParam } from '@/lib/query';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * `/admin` is the admin console's front door: the sign-in screen itself, not a redirect.
 * An admin who already has a session is sent straight through to the dashboard.
 */
export default async function AdminEntryPage({ searchParams }: Props) {
  const cookieStore = await cookies();

  if (hasAdminAuthCookie(cookieStore)) {
    redirect(adminRoutes.dashboard);
  }

  const params = await searchParams;
  const returnTo = readSearchParam(params.returnTo);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#E1F0E4] px-4 py-10 sm:py-12">
      <BrandLogo className="mb-8" ariaLabel="Welluna home" priority imageClassName="w-[220px]" />
      <AdminLoginClient nextPath={returnTo ?? undefined} />
    </main>
  );
}
