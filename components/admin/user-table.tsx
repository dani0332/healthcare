'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  adminSendPasswordReset,
  adminForceSignOut,
  adminGetUserAuditLog,
  adminDeleteUser,
  adminCancelUserDeletion,
  adminSetUserPlan,
  type AdminUserDetails,
} from '@/app/actions/admin'

type Props = {
  initialUsers: AdminUserDetails[]
  initialFilter?: string
  currentUserId: string
}

function formatDate(iso: string | null) {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatDateTime(iso: string | null) {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type AuditEntry = {
  id: string
  created_at: string
  action: string
  resource_type: string
  resource_id: string | null
  metadata: Record<string, unknown> | null
}

const PLAN_COLORS: Record<string, string> = {
  essential: '#5C6D5F',
  solo: '#1A5FA0',
  duo: '#7BAE8A',
  family: '#C47A3A',
}

const PLAN_LABELS: Record<string, string> = {
  essential: 'Essential',
  solo: 'Solo',
  duo: 'Duo',
  family: 'Family',
}

function PlanSelector({
  userId,
  currentPlan,
}: {
  userId: string
  currentPlan: string
}) {
  const [plan, setPlan] = useState(currentPlan)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleChange = async (newPlan: string) => {
    setSaving(true)
    setError(null)
    setPlan(newPlan)
    const result = await adminSetUserPlan(
      userId,
      newPlan as 'essential' | 'solo' | 'duo' | 'family'
    )
    if (result.error) {
      setError(result.error)
      setPlan(currentPlan)
    }
    setSaving(false)
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span
          className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
          style={{ backgroundColor: PLAN_COLORS[plan] ?? '#5C6D5F' }}
        >
          {PLAN_LABELS[plan] ?? plan}
        </span>
        <select
          value={plan}
          disabled={saving}
          onChange={(e) => void handleChange(e.target.value)}
          className="rounded-lg border border-[#E8E0D8] bg-white px-2 py-1 text-xs text-[#1A2E22] focus:border-[#7BAE8A] focus:outline-none disabled:opacity-50"
        >
          <option value="essential">Essential</option>
          <option value="solo">Solo</option>
          <option value="duo">Duo</option>
          <option value="family">Family</option>
        </select>
        {saving && (
          <span className="text-xs text-[#5C6D5F]">Saving…</span>
        )}
      </div>
      {error && (
        <p className="text-xs text-[#A32D2D]">{error}</p>
      )}
    </div>
  )
}

function CancelDeletionButton({ userId }: { userId: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (done)
    return <p className="text-xs font-medium text-[#2D6A4F]">✓ Deletion cancelled successfully</p>

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-[#5C6D5F]">This account is scheduled for deletion</p>
      {error ? <p className="text-xs text-[#A32D2D]">{error}</p> : null}
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          const result = await adminCancelUserDeletion(userId)
          if (result.error) {
            setError(result.error)
            setPending(false)
          } else {
            setDone(true)
            router.refresh()
          }
        }}
        className="rounded-lg border border-[#7BAE8A] bg-[#EBF4EE] px-3 py-2 text-sm font-medium text-[#2D6A4F] transition-colors hover:bg-[#D4EDDA]"
      >
        {pending ? 'Cancelling...' : 'Cancel scheduled deletion'}
      </button>
    </div>
  )
}

function DeleteUserButton({ userId }: { userId: string }) {
  const [confirm, setConfirm] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!confirm)
    return (
      <button
        type="button"
        onClick={() => setConfirm(true)}
        className="w-full rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] px-3 py-2 text-left text-sm font-medium text-[#A32D2D] transition-colors hover:bg-[#FEE2E2]"
      >
        Delete user account
      </button>
    )

  return (
    <div className="space-y-2 rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] p-3">
      <p className="text-sm font-medium text-[#A32D2D]">Permanently delete this account?</p>
      <p className="text-xs text-[#5C6D5F]">
        This cannot be undone. All data associated with this user will be permanently removed.
      </p>
      {error ? <p className="text-xs text-[#A32D2D]">{error}</p> : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            setPending(true)
            setError(null)
            const result = await adminDeleteUser(userId)
            if (result.error) {
              setError(result.error)
              setPending(false)
            } else {
              window.location.reload()
            }
          }}
          className="flex-1 rounded-lg bg-[#A32D2D] px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {pending ? 'Deleting...' : 'Yes, delete'}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setConfirm(false)
            setError(null)
          }}
          className="flex-1 rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm font-medium text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

function UserRow({ user, currentUserId }: { user: AdminUserDetails; currentUserId: string }) {
  const [expanded, setExpanded] = useState(false)
  const [auditLog, setAuditLog] = useState<AuditEntry[] | null>(null)
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function showSuccess(msg: string) {
    setSuccess(msg)
    setTimeout(() => setSuccess(null), 4000)
  }

  async function handleExpand() {
    setExpanded((v) => !v)
    if (!auditLog && !expanded) {
      setLoadingAudit(true)
      const res = await adminGetUserAuditLog(user.id)
      setAuditLog((res.data as AuditEntry[]) ?? [])
      setLoadingAudit(false)
    }
  }

  function handlePasswordReset() {
    if (!window.confirm(`Send password reset email to ${user.email}?`)) return
    startTransition(async () => {
      const res = await adminSendPasswordReset(user.id, user.email)
      if (res.error) { setError(res.error); return }
      showSuccess('Password reset email sent.')
    })
  }

  function handleForceSignOut() {
    if (!window.confirm(`Force sign out ${user.email}? Their current session will end immediately.`)) return
    startTransition(async () => {
      const res = await adminForceSignOut(user.id)
      if (res.error) { setError(res.error); return }
      showSuccess('User signed out.')
    })
  }

  return (
    <article className={`rounded-2xl border bg-white shadow-sm transition-all ${
      user.deletionScheduled ? 'border-[#c45c4a]/40' : 'border-[#E8E0D8]'
    }`}>
      <div
        className="flex cursor-pointer flex-wrap items-start justify-between gap-3 p-4"
        onClick={handleExpand}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">
              {user.fullName || 'No name'}
            </p>
            {user.deletionScheduled ? (
              <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2 py-0.5 text-xs font-semibold text-[#9b4336]">
                Deletion scheduled
              </span>
            ) : null}
            {!user.emailConfirmed ? (
              <span className="rounded-full border border-[#E8B86D]/40 bg-[#FEF7E8] px-2 py-0.5 text-xs font-semibold text-[#9b6a18]">
                Unconfirmed
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-sm text-[#5C6D5F]">{user.email}</p>
          <div className="mt-2">
            <PlanSelector userId={user.id} currentPlan={user.plan} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-[#8A9A8D]">
            <span>Joined {formatDate(user.createdAt)}</span>
            <span>Last login {formatDate(user.lastSignIn)}</span>
            <span>{user.profileCount} profile{user.profileCount !== 1 ? 's' : ''}</span>
            <span>{user.totalMedications} medications</span>
            <span>{user.totalDocuments} documents</span>
          </div>
        </div>
        <span className={`text-xs text-[#8A9A8D] transition-transform ${expanded ? 'rotate-180' : ''}`}>▼</span>
      </div>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] px-4 pb-4 pt-3">
          {success ? (
            <p className="mb-3 rounded-lg border border-[#7BAE8A]/30 bg-[#EBF4EE] px-3 py-2 text-sm font-medium text-[#2d5c3d]">
              ✓ {success}
            </p>
          ) : null}
          {error ? (
            <p className="mb-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm font-medium text-[#7a3d32]" role="alert">
              {error}
            </p>
          ) : null}

          {/* Account details */}
          <div className="mb-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2">
              <p className="text-xs text-[#8A9A8D]">User ID</p>
              <p className="mt-0.5 font-mono text-xs text-[#1A2E22] break-all">{user.id}</p>
            </div>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2">
              <p className="text-xs text-[#8A9A8D]">Last sign in</p>
              <p className="mt-0.5 text-xs text-[#1A2E22]">{formatDateTime(user.lastSignIn)}</p>
            </div>
            {user.deletionScheduled && user.deletionDueAt ? (
              <div className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 sm:col-span-2">
                <p className="text-xs text-[#9b4336]">Deletion scheduled for {formatDate(user.deletionDueAt)}</p>
              </div>
            ) : null}
          </div>

          {/* Actions */}
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePasswordReset}
              disabled={isPending}
              className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-xs font-semibold text-[#45785A] transition hover:bg-[#EBF4EE] disabled:opacity-60"
            >
              Send password reset
            </button>
            <button
              type="button"
              onClick={handleForceSignOut}
              disabled={isPending}
              className="rounded-full border border-[#E8B86D]/50 bg-white px-4 py-2 text-xs font-semibold text-[#9b6a18] transition hover:bg-[#FEF7E8] disabled:opacity-60"
            >
              Force sign out
            </button>
          </div>

          {user.deletionScheduled ? (
            <div className="mt-1 border-t border-[#E8E0D8] pt-3">
              <CancelDeletionButton userId={user.id} />
            </div>
          ) : null}

          {user.id !== currentUserId ? (
            <div className="mt-1 border-t border-[#E8E0D8] pt-3">
              <DeleteUserButton userId={user.id} />
            </div>
          ) : null}

          {/* Audit log */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">
              Recent activity (last 50 events)
            </p>
            {loadingAudit ? (
              <p className="text-sm text-[#8A9A8D]">Loading audit log...</p>
            ) : auditLog && auditLog.length > 0 ? (
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {auditLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#1A2E22]">
                      {entry.action.replace(/_/g, ' ')}
                    </span>
                    <span className="shrink-0 text-[#8A9A8D]">
                      {formatDateTime(entry.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : auditLog ? (
              <p className="text-sm text-[#8A9A8D]">No audit events found.</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  )
}

export function UserTable({ initialUsers, initialFilter = '', currentUserId }: Props) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState(initialFilter)

  const filtered = initialUsers.filter((u) => {
    if (filter === 'deletion' && !u.deletionScheduled) return false
    if (!search.trim()) return true
    const s = search.toLowerCase()
    return (
      u.email.toLowerCase().includes(s) ||
      u.fullName.toLowerCase().includes(s)
    )
  })

  return (
    <div>
      <div className="mb-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
        />
      </div>

      {filter === 'deletion' ? (
        <div className="mb-4 flex items-center gap-2">
          <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-semibold text-[#9b4336]">
            Showing: Pending deletions
          </span>
          <button
            type="button"
            onClick={() => setFilter('')}
            className="text-xs text-[#8A9A8D] hover:text-[#1A2E22] transition-colors"
          >
            Clear filter ×
          </button>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
          <p className="text-[#5C6D5F]">
            {search ? 'No users match your search.' : 'No users found.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-[#8A9A8D]">
            Showing {filtered.length} user{filtered.length !== 1 ? 's' : ''}
          </p>
          {filtered.map((user) => (
            <UserRow key={user.id} user={user} currentUserId={currentUserId} />
          ))}
        </div>
      )}
    </div>
  )
}
