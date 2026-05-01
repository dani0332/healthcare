'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { setUserMode } from '@/app/actions/onboarding'

type Mode = 'self' | 'caregiver' | null

type CareProfileListItem = {
  id: string
  fullName: string
}

type Props = {
  mode: Mode
  hasSelfProfile: boolean
  hasLovedOneProfile: boolean
  profiles: CareProfileListItem[]
}

export function CareProfilesSection({ mode, hasSelfProfile, hasLovedOneProfile, profiles }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const nextMode: 'self' | 'caregiver' = mode === 'self' ? 'caregiver' : 'self'

  const modeDisplay =
    mode === 'self'
      ? { icon: '🧘', label: 'My Health' }
      : mode === 'caregiver'
        ? { icon: '🤝', label: 'Someone I care for' }
        : { icon: '•', label: 'Not set' }

  return (
    <div className="mt-8 border-t border-[#E8E0D8] pt-6">
      <h3 className="font-display text-lg text-[#1A2E22]">Care Profiles</h3>
      <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">
          Who are you managing care for?
        </p>
        <p className="mt-2 text-sm font-medium text-[#1A2E22]">
          <span aria-hidden className="mr-2">
            {modeDisplay.icon}
          </span>
          {modeDisplay.label}
        </p>
        {mode == null ? (
          <p className="mt-1 text-xs text-[#8A9A8D]">
            Complete setup to choose a primary mode.
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {mode === 'caregiver' && !hasSelfProfile ? (
          <Link
            href="/onboarding/profile?mode=self"
            className="inline-flex items-center justify-center rounded-xl border border-[#7BAE8A]/40 bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
          >
            + Add a profile for yourself
          </Link>
        ) : null}
        {mode === 'self' && !hasLovedOneProfile ? (
          <Link
            href="/onboarding/profile?mode=caregiver"
            className="inline-flex items-center justify-center rounded-xl border border-[#7BAE8A]/40 bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
          >
            + Add a profile for a loved one
          </Link>
        ) : null}
      </div>

      {profiles.length > 0 ? (
        <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">
            Your profiles
          </p>
          <ul className="mt-3 space-y-2">
            {profiles.map((profile) => (
              <li key={profile.id} className="flex items-center justify-between gap-3">
                <span className="truncate text-sm text-[#1A2E22]">{profile.fullName}</span>
                <Link
                  href={`/profile/${encodeURIComponent(profile.id)}/edit`}
                  className="shrink-0 text-xs font-medium text-[#7BAE8A] underline underline-offset-2 hover:text-[#4A7A5C]"
                >
                  Edit profile
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => {
          setError(null)
          setSuccess(null)
          setIsDialogOpen(true)
        }}
        className="mt-4 text-sm font-medium text-[#45785A] underline-offset-2 hover:underline"
      >
        Change who you're managing care for
      </button>

      {error ? (
        <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="mt-3 rounded-lg border border-[#7BAE8A]/35 bg-[#EBF4EE] px-3 py-2 text-sm text-[#2d5c3d]">
          {success}
        </p>
      ) : null}

      {isDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-xl">
            <h4 className="font-display text-xl text-[#1A2E22]">Change care mode</h4>
            <p className="mt-2 text-sm text-[#5C6D5F]">
              Switching your primary mode won't affect your existing profiles.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setIsDialogOpen(false)}
                className="flex-1 rounded-xl border border-[#E8E0D8] px-4 py-2 text-sm font-semibold text-[#5C6D5F] hover:text-[#1A2E22]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const result = await setUserMode(nextMode)
                    if ('error' in result) {
                      setError(result.error)
                      return
                    }
                    setSuccess('Primary mode updated.')
                    setIsDialogOpen(false)
                  })
                }}
                className="flex-1 rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C] disabled:opacity-60"
              >
                {isPending ? 'Saving…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
