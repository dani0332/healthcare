'use client';

import Link from 'next/link';
import { getApiErrorMessage } from '@/lib/api-client';
import { adminRoutes } from '@/lib/routes';
import { useGetAdminStatsQuery } from '@/store/api/adminApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import { AdminShell } from './admin-shell';
import { ADMIN_CARD_CLASS, ADMIN_WIDE_CONTENT_CLASS } from './admin-ui';

export function AdminDashboard() {
  const admin = useAppSelector(selectAdminSession);
  const canSeeStats = Boolean(admin?.permissions.includes('platform.dashboard.view'));
  const { data: stats, error, isLoading } = useGetAdminStatsQuery(undefined, { skip: !canSeeStats });

  const statCards = [
    { label: 'Total users', value: stats?.totalUsers ?? 0, color: '#3B6B4E' },
    { label: 'Care profiles', value: stats?.totalProfiles ?? 0, color: '#3B6B4E' },
    { label: 'Medications tracked', value: stats?.totalMedications ?? 0, color: '#3B6B4E' },
    { label: 'Documents stored', value: stats?.totalDocuments ?? 0, color: '#3B6B4E' },
    { label: 'Pending deletions', value: stats?.pendingDeletions ?? 0, color: (stats?.pendingDeletions ?? 0) > 0 ? '#c45c4a' : '#3B6B4E' },
  ];

  // Each tile declares the permission that makes its destination usable, so an admin is
  // never shown a card that would 403 the moment they click it.
  const quickActions = [
    {
      title: 'User Management',
      body: 'Search users, reset passwords, force sign out, view account details and audit logs.',
      href: adminRoutes.users,
      permission: 'users.read',
      iconBg: '#EBF4EE',
      iconStroke: '#315C42',
      icon: 'users',
    },
    {
      title: 'Admin Accounts',
      body: 'Create admins, assign roles, disable access, reset credentials and two-factor.',
      href: adminRoutes.admins,
      permission: 'admins.read',
      iconBg: '#EBF1FB',
      iconStroke: '#1A5FA0',
      icon: 'users',
    },
    {
      title: 'Roles and Permissions',
      body: 'Define what each kind of admin can reach. Build roles from the permission catalog.',
      href: adminRoutes.roles,
      permission: 'roles.read',
      iconBg: '#F3EEE8',
      iconStroke: '#5C6D5F',
      icon: 'grid',
    },
    {
      title: 'Pending Deletions',
      body: `Review accounts scheduled for deletion. ${(stats?.pendingDeletions ?? 0) > 0 ? `${stats?.pendingDeletions ?? 0} pending.` : 'None pending.'}`,
      href: `${adminRoutes.users}?filter=deletion`,
      permission: 'users.read',
      iconBg: '#fdf4f2',
      iconStroke: '#c45c4a',
      icon: 'trash',
    },
    {
      title: 'Waitlist',
      body: `Everyone waiting for launch. ${
        stats?.waitlistTotal === undefined ? 'View sign-ups and invite them.' : `${stats.waitlistTotal} waiting.`
      }`,
      href: adminRoutes.waitlist,
      permission: 'waitlist.read',
      iconBg: '#FEF7E8',
      iconStroke: '#9b6a18',
      icon: 'grid',
    },
    {
      title: 'Platform Settings',
      body: 'Limits and thresholds that used to need a code change: upload sizes, note lengths, search depth, AI limits.',
      href: adminRoutes.settings,
      permission: 'settings.read',
      iconBg: '#F3EEE8',
      iconStroke: '#5C6D5F',
      icon: 'grid',
    },
    {
      title: 'Feature Flags',
      body: 'Turn platform capabilities on or off without a deploy, including plan-limit enforcement.',
      href: adminRoutes.featureFlags,
      permission: 'feature_flags.read',
      iconBg: '#EBF4EE',
      iconStroke: '#315C42',
      icon: 'grid',
    },
    {
      title: 'Plans and Limits',
      body: 'Prices, plan copy, and the limits actually enforced on profiles, circle members, medications, and storage.',
      href: adminRoutes.plans,
      permission: 'subscriptions.read',
      iconBg: '#FEF7E8',
      iconStroke: '#9b6a18',
      icon: 'grid',
    },
    {
      title: 'Content',
      body: 'Marketing and legal copy with drafts and publishing, including the HIPAA and BAA pages.',
      href: adminRoutes.content,
      permission: 'content.read',
      iconBg: '#EBF1FB',
      iconStroke: '#1A5FA0',
      icon: 'audit',
    },
    {
      title: 'Catalogs',
      body: 'Medication frequencies, preventive care rules, and the caregiver guide.',
      href: adminRoutes.catalogs,
      permission: 'catalogs.read',
      iconBg: '#EBF4EE',
      iconStroke: '#315C42',
      icon: 'grid',
    },
    {
      title: 'Platform Audit Log',
      body: 'View all actions across all users and admins. Filter by actor, action type, or date.',
      href: adminRoutes.audit,
      permission: 'audit.read',
      iconBg: '#EBF1FB',
      iconStroke: '#1A5FA0',
      icon: 'audit',
    },
  ] as const;

  const visibleActions = quickActions.filter((action) => admin?.permissions.includes(action.permission));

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
    <AdminShell requiredPermission="platform.dashboard.view">
      <main className="pb-12 pt-6 sm:pb-16 sm:pt-8">
        <div className={ADMIN_WIDE_CONTENT_CLASS}>
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#315C42]">Admin</p>
              <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Admin Dashboard
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">Manage users, accounts, and platform health.</p>
            </div>
            <div className="rounded-lg border border-[#E6EDEB] bg-white px-3 py-2 text-sm font-medium text-[#315C42]">
              {admin?.permissions.length ?? 0} permissions granted
            </div>
          </div>

          {error ? <div className="mb-6 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32]">{getApiErrorMessage(error)}</div> : null}

          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {statCards.map((stat) => (
              <div key={stat.label} className={`${ADMIN_CARD_CLASS} p-5`}>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold" style={{ color: stat.color }}>{isLoading ? '-' : stat.value.toLocaleString()}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {visibleActions.map((action) => (
              <Link key={action.title} href={action.href} className={`${ADMIN_CARD_CLASS} block p-5 transition-colors hover:border-[#B8D8C2] hover:bg-[#FCFEFC] focus:outline-none focus:ring-2 focus:ring-[#108135]/15 sm:p-6`}>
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
    </AdminShell>
  );
}
