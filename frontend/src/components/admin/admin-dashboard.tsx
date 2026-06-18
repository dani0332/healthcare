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

  const quickActions = [
    {
      title: 'User Management',
      body: 'Search users, reset passwords, force sign out, view account details and audit logs.',
      href: '/admin/users',
      iconBg: '#EBF4EE',
      iconStroke: '#4A7A5C',
      icon: 'users',
    },
    {
      title: 'Pending Deletions',
      body: `Review accounts scheduled for deletion. ${(stats?.pendingDeletions ?? 0) > 0 ? `${stats?.pendingDeletions ?? 0} pending.` : 'None pending.'}`,
      href: '/admin/users?filter=deletion',
      iconBg: '#fdf4f2',
      iconStroke: '#c45c4a',
      icon: 'trash',
    },
    {
      title: 'Platform Audit Log',
      body: 'View all actions across all users. Filter by user, action type, or date. Full event history with metadata.',
      href: '/admin/audit',
      iconBg: '#EBF1FB',
      iconStroke: '#1A5FA0',
      icon: 'audit',
    },
    {
      title: 'Back to App',
      body: 'Return to the main WellunaCare dashboard.',
      href: '/dashboard',
      iconBg: '#EBF4EE',
      iconStroke: '#4A7A5C',
      icon: 'grid',
    },
  ] as const;

  function renderIcon(action: (typeof quickActions)[number]) {
    if (action.icon === 'users') {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={action.iconStroke} strokeWidth="1.75">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9" cy="7" r="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    }
    if (action.icon === 'trash') {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={action.iconStroke} strokeWidth="1.75">
          <polyline points="3 6 5 6 21 6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 11v6M14 11v6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    }
    if (action.icon === 'audit') {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={action.iconStroke} strokeWidth="1.75">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"
          />
        </svg>
      );
    }
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={action.iconStroke} strokeWidth="1.75">
        <rect x="3" y="3" width="7" height="7" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="14" y="3" width="7" height="7" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="3" y="14" width="7" height="7" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="14" y="14" width="7" height="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <AdminGate>
      <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c45c4a]">Admin</p>
              <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Admin Dashboard
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">Manage users, accounts, and platform health.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1.5 text-xs font-bold text-[#9b4336]">
                Admin access only
              </div>
              <button type="button" onClick={handleSignOut} className="rounded-full bg-[#1A2E22] px-4 py-2 text-xs font-bold text-white">
                Sign out
              </button>
            </div>
          </div>

          {error ? <div className="mb-6 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32]">{getApiErrorMessage(error)}</div> : null}

          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {statCards.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold" style={{ color: stat.color }}>{isLoading ? '-' : stat.value.toLocaleString()}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {quickActions.map((action) => (
              <Link key={action.title} href={action.href} className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm transition hover:-translate-y-px hover:shadow-md">
                <div className="mb-3 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: action.iconBg }}>
                    {renderIcon(action)}
                  </div>
                  <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">{action.title}</h2>
                </div>
                <p className="text-sm leading-6 text-[#5C6D5F]">{action.body}</p>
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
