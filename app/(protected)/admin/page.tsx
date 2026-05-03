import { redirect } from 'next/navigation'
import Link from 'next/link'
import { isAdmin } from '@/lib/admin'
import { adminGetStats } from '@/app/actions/admin'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const admin = await isAdmin()
  if (!admin) redirect('/dashboard')

  const stats = await adminGetStats()

  const statCards = [
    { label: 'Total users', value: stats.totalUsers, color: '#7BAE8A' },
    { label: 'Care profiles', value: stats.totalProfiles, color: '#7BAE8A' },
    { label: 'Medications tracked', value: stats.totalMedications, color: '#7BAE8A' },
    { label: 'Documents stored', value: stats.totalDocuments, color: '#7BAE8A' },
    { label: 'Pending deletions', value: stats.pendingDeletions, color: stats.pendingDeletions > 0 ? '#c45c4a' : '#7BAE8A' },
  ]

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c45c4a]">Admin</p>
            <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Manage users, accounts, and platform health.
            </p>
          </div>
          <div className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1.5 text-xs font-semibold text-[#9b4336]">
            Admin access only
          </div>
        </div>

        {stats.error ? (
          <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32] mb-6">
            {stats.error}
          </div>
        ) : null}

        {/* Stats grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 mb-8">
          {statCards.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">
                {stat.label}
              </p>
              <p className="mt-2 font-display text-3xl font-medium" style={{ color: stat.color }}>
                {stat.value.toLocaleString()}
              </p>
            </div>
          ))}
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/admin/users"
            className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm transition hover:-translate-y-px hover:shadow-md"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF4EE]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4A7A5C" strokeWidth="1.75">
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="9" cy="7" r="4" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h2 className="font-display text-lg text-[#1A2E22]">User Management</h2>
            </div>
            <p className="text-sm text-[#5C6D5F]">
              Search users, reset passwords, force sign out, view account details and audit logs.
            </p>
          </Link>

          <Link
            href="/admin/users?filter=deletion"
            className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm transition hover:-translate-y-px hover:shadow-md"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fdf4f2]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c45c4a" strokeWidth="1.75">
                  <polyline points="3 6 5 6 21 6" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M10 11v6M14 11v6" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h2 className="font-display text-lg text-[#1A2E22]">Pending Deletions</h2>
            </div>
            <p className="text-sm text-[#5C6D5F]">
              Review accounts scheduled for deletion. {stats.pendingDeletions > 0 ? `${stats.pendingDeletions} pending.` : 'None pending.'}
            </p>
          </Link>

          <Link
            href="/admin/audit"
            className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm transition hover:-translate-y-px hover:shadow-md"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1FB]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1A5FA0" strokeWidth="1.75">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <h2 className="font-display text-lg text-[#1A2E22]">Platform Audit Log</h2>
            </div>
            <p className="text-sm text-[#5C6D5F]">
              View all actions across all users. Filter by user, action type, or date. Full event history with metadata.
            </p>
          </Link>

          <Link
            href="/dashboard"
            className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm transition hover:-translate-y-px hover:shadow-md"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF4EE]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4A7A5C" strokeWidth="1.75">
                  <rect x="3" y="3" width="7" height="7" strokeLinecap="round" strokeLinejoin="round"/>
                  <rect x="14" y="3" width="7" height="7" strokeLinecap="round" strokeLinejoin="round"/>
                  <rect x="3" y="14" width="7" height="7" strokeLinecap="round" strokeLinejoin="round"/>
                  <rect x="14" y="14" width="7" height="7" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h2 className="font-display text-lg text-[#1A2E22]">Back to App</h2>
            </div>
            <p className="text-sm text-[#5C6D5F]">
              Return to the main KinCare dashboard.
            </p>
          </Link>
        </div>
      </div>
    </main>
  )
}
