'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useState, useTransition } from 'react'
import { inviteCircleMember } from '@/app/actions/circle'

type CircleRoleValue = 'admin' | 'editor' | 'caregiver' | 'viewer'

const ROLE_OPTIONS: { value: CircleRoleValue; label: string; description: string }[] = [
  {
    value: 'admin',
    label: 'Admin',
    description: 'Full access, can invite others',
  },
  {
    value: 'editor',
    label: 'Editor',
    description: 'Can edit care details',
  },
  {
    value: 'caregiver',
    label: 'Caregiver',
    description: 'Can add notes and log daily care',
  },
  {
    value: 'viewer',
    label: 'Viewer',
    description: 'Read-only access',
  },
]

type Props = {
  profileId: string
}

export function InviteForm({ profileId }: Props) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<CircleRoleValue>('viewer')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const result = await inviteCircleMember({
        profileId,
        email,
        fullName,
        role,
      })
      if ('error' in result) {
        setError(result.error)
        return
      }
      setEmail('')
      setFullName('')
      setRole('viewer')
      setSuccess('Invitation sent. They will appear in the list as pending until they accept.')
      router.refresh()
    })
  }

  const selected = ROLE_OPTIONS.find((o) => o.value === role) ?? ROLE_OPTIONS[3]

  const fieldClass =
    'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'

  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          className="rounded-xl border border-[#7BAE8A]/45 bg-[#7BAE8A]/12 px-4 py-3 text-sm text-[#2d5c3d]"
          role="status"
        >
          {success}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="invite-email">
          Email <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="invite-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={fieldClass}
          placeholder="name@example.com"
          autoComplete="email"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="invite-full-name">
          Full name <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="invite-full-name"
          name="fullName"
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className={fieldClass}
          placeholder="Their name as it should appear in KinCare"
          autoComplete="name"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="invite-role">
          Role <span className="text-[#b85a2c]">*</span>
        </label>
        <select
          id="invite-role"
          name="role"
          value={role}
          onChange={(e) => setRole(e.target.value as CircleRoleValue)}
          className={fieldClass}
        >
          {ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} — {opt.description}
            </option>
          ))}
        </select>
        <p className="mt-2 rounded-lg border border-[#F2A97E]/30 bg-[#F2A97E]/10 px-3 py-2 text-xs leading-relaxed text-[#5c3d28]">
          <span className="font-semibold text-[#2d4a38]">{selected.label}:</span>{' '}
          {selected.description}
        </p>
      </div>

      <div className="border-t border-[#7BAE8A]/20 pt-6">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
              Sending…
            </span>
          ) : (
            'Send invitation'
          )}
        </button>
      </div>
    </form>
  )
}
