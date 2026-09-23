import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminLoginClient } from '@/components/admin/admin-login-client';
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
    <main className="flex min-h-screen items-center justify-center bg-[#F3EEE8] px-4 py-12">
      <AdminLoginClient nextPath={returnTo ?? undefined} />
    </main>
  );
}
