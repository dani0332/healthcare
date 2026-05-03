import { redirect } from 'next/navigation'
import Link from 'next/link'
import { isAdmin } from '@/lib/admin'
import { createClient } from '@/lib/supabase/server'
import { adminGetUsers } from '@/app/actions/admin'
import { UserTable } from '@/components/admin/user-table'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function AdminUsersPage({ searchParams }: Props) {
  const admin = await isAdmin()
  if (!admin) redirect('/dashboard')
  const q = await searchParams
  const filter = typeof q.filter === 'string' ? q.filter : ''

  const { users, total, error } = await adminGetUsers('', 1, 100)

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const currentUserId = user?.id ?? ''

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] hover:text-[#1A2E22] mb-3"
            >
              ← Admin dashboard
            </Link>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c45c4a]">Admin</p>
            <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              User Management
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              {total} total user{total !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32] mb-6">
            {error}
          </div>
        ) : null}

        <UserTable initialUsers={users} initialFilter={filter} currentUserId={currentUserId} />
      </div>
    </main>
  )
}
