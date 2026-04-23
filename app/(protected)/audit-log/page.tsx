import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

type AuditRow = {
  id: string
  created_at: string
  user_email: string | null
  user_name: string | null
  action: string
  resource_type: string
  resource_id: string | null
  profile_id: string | null
  metadata: Record<string, unknown> | null
}

function formatAction(action: string): string {
  return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const ACTION_COLORS: Record<string, { bg: string; text: string }> = {
  view: { bg: '#EBF4EE', text: '#2d5c3d' },
  create: { bg: '#F0EEF8', text: '#4a3d7a' },
  update: { bg: '#FEF7E8', text: '#9b6a18' },
  delete: { bg: '#fdf4f2', text: '#9b4336' },
  log: { bg: '#EBF4EE', text: '#2d5c3d' },
  upload: { bg: '#F0EEF8', text: '#4a3d7a' },
  invite: { bg: '#FEF7E8', text: '#9b6a18' },
  export: { bg: '#FEF7E8', text: '#9b6a18' },
  login: { bg: '#F3EEE8', text: '#5C6D5F' },
  logout: { bg: '#F3EEE8', text: '#5C6D5F' },
}

function getActionColor(action: string) {
  const prefix = action.split('_')[0]
  return ACTION_COLORS[prefix] ?? { bg: '#F3EEE8', text: '#5C6D5F' }
}

export default async function AuditLogPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: logs, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(200)

  const auditLogs = (logs ?? []) as AuditRow[]

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
            KinCare
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            Audit Log
          </h1>
          <p className="mt-1 text-sm text-[#5C6D5F]">
            A record of all actions taken in your account. Retained for 6 years per HIPAA requirements.
          </p>
        </div>

        {error ? (
          <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32]">
            Could not load audit log. Please try again.
          </div>
        ) : auditLogs.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
            <p className="text-[#5C6D5F]">No audit events recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {auditLogs.map((log) => {
              const colors = getActionColor(log.action)
              return (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                          style={{
                            backgroundColor: colors.bg,
                            color: colors.text,
                          }}
                        >
                          {formatAction(log.action)}
                        </span>
                        <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs text-[#5C6D5F]">
                          {log.resource_type}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#8A9A8D]">
                        <span>{log.user_name ?? log.user_email ?? 'Unknown user'}</span>
                        {log.resource_id ? (
                          <span>ID: {log.resource_id.slice(0, 8)}…</span>
                        ) : null}
                        {log.metadata ? (
                          <span>
                            {Object.entries(log.metadata)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' · ')}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <time
                      dateTime={log.created_at}
                      className="shrink-0 text-xs text-[#8A9A8D]"
                    >
                      {formatDate(log.created_at)}
                    </time>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="mt-6 text-center">
          <p className="text-xs text-[#8A9A8D]">
            Showing the 200 most recent events. Full log retained per HIPAA requirements.
          </p>
        </div>
      </div>
    </main>
  )
}
