import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/admin'
import { adminGetAuditLog } from '@/app/actions/admin'

export const dynamic = 'force-dynamic'

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string
    filterEmail?: string
    action?: string
  }>
}) {
  const admin = await isAdmin()
  if (!admin) redirect('/dashboard')

  const params = await searchParams
  const parsed = Number.parseInt(params.page ?? '1', 10)
  const page = Math.max(1, Number.isNaN(parsed) ? 1 : parsed)
  const filterEmail = params.filterEmail ?? undefined
  const filterAction = params.action ?? undefined

  const { logs, total, error } = await adminGetAuditLog(page, 50, filterEmail, filterAction)

  const totalPages = Math.ceil((total ?? 0) / 50)

  const qEmail = filterEmail ? `&filterEmail=${encodeURIComponent(filterEmail)}` : ''
  const qAction = filterAction ? `&action=${encodeURIComponent(filterAction)}` : ''
  const qs = `${qEmail}${qAction}`

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl text-[#1A2E22]">Platform Audit Log</h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">{total ?? 0} total events across all users</p>
          </div>

          <Link
            href="/admin"
            className="text-sm text-[#5C6D5F] transition-colors hover:text-[#1A2E22]"
          >
            ← Back to admin
          </Link>
        </div>

        <form method="GET" className="flex flex-wrap gap-3">
          <input
            type="text"
            name="filterEmail"
            defaultValue={filterEmail ?? ''}
            placeholder="Filter by email or partial email..."
            className="w-64 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#5C6D5F] focus:border-[#7BAE8A] focus:outline-none"
          />
          <input
            type="text"
            name="action"
            defaultValue={filterAction ?? ''}
            placeholder="Filter by action..."
            className="w-48 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#5C6D5F] focus:border-[#7BAE8A] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Filter
          </button>
          {filterEmail || filterAction ? (
            <Link
              href="/admin/audit"
              className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
            >
              Clear
            </Link>
          ) : null}
        </form>

        {error ? (
          <div className="rounded-2xl border border-[#A32D2D]/30 bg-[#FDF0F0] px-5 py-4">
            <p className="text-sm text-[#A32D2D]">{error}</p>
          </div>
        ) : null}

        {!error ? (
          <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8E0D8] bg-[#F3EEE8]">
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                      Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                      User
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                      Action
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                      Resource
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E0D8]">
                  {(logs ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#5C6D5F]">
                        No audit log entries found.
                      </td>
                    </tr>
                  ) : (
                    (logs ?? []).map((log) => (
                      <tr key={log.id} className="transition-colors hover:bg-[#F3EEE8]">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5C6D5F]">
                          {new Date(log.created_at).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </td>
                        <td className="max-w-[160px] px-4 py-3 text-xs text-[#1A2E22]">
                          <p className="truncate">{log.user_email ?? 'Unknown'}</p>
                          <p className="truncate font-mono text-[10px] text-[#5C6D5F]">
                            {log.user_id ? `${log.user_id.slice(0, 8)}...` : '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5C6D5F]">{log.resource_type ?? '—'}</td>
                        <td className="max-w-[200px] px-4 py-3 text-xs text-[#5C6D5F]">
                          {log.metadata ? (
                            <span className="block truncate font-mono text-[10px]">
                              {(() => {
                                const s = JSON.stringify(log.metadata)
                                return s.length > 80 ? `${s.slice(0, 80)}...` : s
                              })()}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E0D8] px-4 py-3">
                <p className="text-xs text-[#5C6D5F]">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  {page > 1 ? (
                    <Link
                      href={`/admin/audit?page=${page - 1}${qs}`}
                      className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
                    >
                      ← Previous
                    </Link>
                  ) : null}
                  {page < totalPages ? (
                    <Link
                      href={`/admin/audit?page=${page + 1}${qs}`}
                      className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
                    >
                      Next →
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  )
}
