'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes } from '@/lib/routes';
import { useGetAdminStatsQuery } from '@/store/api/adminApi';
import { useLogoutMutation, useMeQuery } from '@/store/api/authApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectAuthUser, selectIsAuthenticated } from '@/store/slices/authSlice';
import { SessionTimeoutController } from '@/components/layout/session-timeout-controller';

function AdminGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectAuthUser);
  const shouldHydrateSession = !authInitialized || !isAuthenticated;
  const { isLoading, isFetching } = useMeQuery(undefined, { skip: !shouldHydrateSession });
  const isResolvingSession = !authInitialized || (!isAuthenticated && (isLoading || isFetching));

  useEffect(() => {
    if (isResolvingSession) return;
    if (!isAuthenticated || !user) {
      router.replace(authRoutes.adminLogin);
      return;
    }
    if (!user.isAdmin) router.replace(authRoutes.dashboard);
  }, [isAuthenticated, isResolvingSession, router, user]);

  if (isResolvingSession || !user || !user.isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3eee8] px-6 text-[#1a2e22]">
        <div className="rounded-lg border border-[#e8e0d8] bg-white px-6 py-5 text-sm font-semibold text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading admin dashboard...
        </div>
      </main>
    );
  }

  return <>{children}</>;
}

export function AdminDashboard() {
  const router = useRouter();
  const [logout] = useLogoutMutation();
  const { data: stats, error, isLoading } = useGetAdminStatsQuery();

  const handleSignOut = async () => {
    try {
      await logout().unwrap();
    } finally {
      toast.success('You have been signed out.');
      router.replace(authRoutes.adminLogin);
    }
  };

  const statCards = [
    { label: 'Total users', value: stats?.totalUsers ?? 0, color: '#7BAE8A' },
    { label: 'Care profiles', value: stats?.totalProfiles ?? 0, color: '#7BAE8A' },
    { label: 'Medications tracked', value: stats?.totalMedications ?? 0, color: '#7BAE8A' },
    { label: 'Documents stored', value: stats?.totalDocuments ?? 0, color: '#7BAE8A' },
    { label: 'Pending deletions', value: stats?.pendingDeletions ?? 0, color: (stats?.pendingDeletions ?? 0) > 0 ? '#c45c4a' : '#7BAE8A' },
  ];

  return (
    <AdminGate>
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c45c4a]">Admin</p>
              <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Admin Dashboard
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">Manage users, accounts, and platform health.</p>
            </div>
            <button type="button" onClick={handleSignOut} className="rounded-full bg-[#1A2E22] px-5 py-2.5 text-sm font-bold text-white">
              Sign out
            </button>
          </div>

          {error ? <div className="mb-6 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32]">{getApiErrorMessage(error)}</div> : null}

          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {statCards.map((stat) => (
              <div key={stat.label} className="rounded-lg border border-[#E8E0D8] bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold" style={{ color: stat.color }}>{isLoading ? '-' : stat.value.toLocaleString()}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['User Management', 'Search users, reset passwords, force sign out, review account details and audit logs.', '/admin/dashboard/users'],
              ['Pending Deletions', `${stats?.pendingDeletions ?? 0} account${(stats?.pendingDeletions ?? 0) === 1 ? '' : 's'} pending deletion review.`, '/admin/dashboard/users?filter=deletion'],
              ['Platform Audit Log', 'View all actions across users with action, resource, and metadata filters.', '/admin/dashboard/audit'],
              ['Back to App', 'Return to the main WellunaCare dashboard.', '/dashboard'],
            ].map(([title, body, href]) => (
              <Link key={title} href={href} className="rounded-lg border border-[#E8E0D8] bg-white p-6 shadow-sm transition hover:-translate-y-px hover:shadow-md">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">{title}</h2>
                <p className="mt-3 text-sm leading-6 text-[#5C6D5F]">{body}</p>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <SessionTimeoutController />
    </AdminGate>
  );
}

export { AdminGate };
