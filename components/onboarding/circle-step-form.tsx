'use client'

import { type FormEvent, useState, useTransition } from 'react'
import { inviteCircleMemberOnboarding } from '@/app/actions/onboarding'

type Props = {
  profileId: string
  profileState: string
  medicationState: string
}

type Role = 'admin' | 'editor' | 'caregiver' | 'viewer'

const ROLE_OPTIONS: { value: Role; label: string; description: string }[] = [
  { value: 'admin', label: 'Admin', description: 'Full access and can invite others' },
  { value: 'editor', label: 'Editor', description: 'Can update care information' },
  { value: 'caregiver', label: 'Caregiver', description: 'Can add notes and daily updates' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access' },
]

export function OnboardingCircleStepForm({ profileId, profileState, medicationState }: Props) {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    startTransition(async () => {
      const result = await inviteCircleMemberOnboarding({
        profileId,
        email,
        fullName,
        role,
        profileState,
        medicationState,
      })
      if (result?.error) setError(result.error)
    })
  }

  return (
    <form id="onboarding-circle-form" onSubmit={onSubmit} className="space-y-4">
      {error ? <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p> : null}

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-circle-email">Email address *</label>
        <input
          id="ob-circle-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          placeholder="name@example.com"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-circle-name">Full name *</label>
        <input
          id="ob-circle-name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          placeholder="Their full name"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-circle-role">Role *</label>
        <select
          id="ob-circle-role"
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
        >
          {ROLE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label} - {option.description}
            </option>
          ))}
        </select>
      </div>

      <p className="rounded-xl border border-[#7BAE8A]/25 bg-[#EBF4EE] px-4 py-3 text-sm text-[#2d5c3d]">
        They&apos;ll receive an invitation and can join at any time.
      </p>

      {isPending ? <p className="text-sm text-[#8A9A8D]">Sending invitation...</p> : null}
    </form>
  )
}
