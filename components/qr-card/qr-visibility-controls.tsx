'use client'

import React, { useEffect, useRef, useState, useTransition } from 'react'
import {
  type QrVisibility,
  updateQrVisibility,
} from '@/app/actions/qr-visibility'
import { QR_VISIBILITY_LABELS } from '@/lib/qr-visibility-utils'

type Props = {
  profileId: string
  initialVisibility: QrVisibility
  onVisibilityChange?: (visibility: QrVisibility) => void
}

const FIELD_GROUPS: { label: string; fields: (keyof QrVisibility)[] }[] = [
  {
    label: 'Identity',
    fields: ['show_age', 'show_date_of_birth', 'show_blood_type'],
  },
  {
    label: 'Medical',
    fields: [
      'show_medical_conditions',
      'show_allergies',
      'show_medications',
      'show_primary_care_doctor',
    ],
  },
  {
    label: 'Other',
    fields: ['show_insurance', 'show_pinned_notes'],
  },
]

const COMBINED_FIELDS: {
  label: string
  group: string
  fields: (keyof QrVisibility)[]
}[] = [
  {
    label: 'Emergency contact',
    group: 'Emergency contact',
    fields: ['show_emergency_contact_name', 'show_emergency_contact_phone'],
  },
]

export function QrVisibilityControls({ profileId, initialVisibility, onVisibilityChange }: Props) {
  const [open, setOpen] = useState(false)
  const [visibility, setVisibility] = useState<QrVisibility>(initialVisibility)

  // Sync state when profile changes (initialVisibility prop changes)
  const prevProfileId = useRef(profileId)
  useEffect(() => {
    if (prevProfileId.current !== profileId) {
      prevProfileId.current = profileId
      setVisibility(initialVisibility)
      onVisibilityChange?.(initialVisibility)
    }
  }, [profileId, initialVisibility, onVisibilityChange])
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function toggle(field: keyof QrVisibility) {
    const updated = { ...visibility, [field]: !visibility[field] }
    setVisibility(updated)
    onVisibilityChange?.(updated)
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const res = await updateQrVisibility(profileId, updated)
      if (res.error) {
        setError(res.error)
        setVisibility(visibility)
        return
      }
      setSuccess('Visibility updated.')
      setTimeout(() => setSuccess(null), 3000)
    })
  }

  function toggleCombined(fields: (keyof QrVisibility)[]) {
    const currentValue = fields.every((f) => visibility[f])
    const updated = {
      ...visibility,
      ...Object.fromEntries(fields.map((f) => [f, !currentValue])),
    }
    setVisibility(updated as QrVisibility)
    onVisibilityChange?.(updated as QrVisibility)
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const res = await updateQrVisibility(profileId, updated as QrVisibility)
      if (res.error) {
        setError(res.error)
        setVisibility(visibility)
        return
      }
      setSuccess('Visibility updated.')
      setTimeout(() => setSuccess(null), 3000)
    })
  }

  const enabledCount = (Object.keys(visibility) as (keyof QrVisibility)[])
    .filter((k) => k !== 'show_prescribing_doctors' && k !== 'show_pharmacy')
    .filter((k) => visibility[k])
    .length

  const totalCount = (Object.keys(visibility) as (keyof QrVisibility)[])
    .filter((k) => k !== 'show_prescribing_doctors' && k !== 'show_pharmacy')
    .length

  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <div>
          <p className="text-sm font-semibold text-[#1A2E22]">
            Customize what&apos;s visible
          </p>
          <p className="mt-0.5 text-xs text-[#8A9A8D]">
            {enabledCount} of {totalCount} fields shown to emergency responders
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isPending ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#7BAE8A]/40 border-t-[#7BAE8A]" />
          ) : null}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`text-[#8A9A8D] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </button>

      {open ? (
        <div className="border-t border-[#E8E0D8] px-5 pb-5 pt-4">
          <p className="mb-4 text-xs text-[#8A9A8D]">
            <span className="font-semibold text-[#1A2E22]">Full name</span> is always visible and cannot be hidden.
          </p>

          {error ? (
            <p className="mb-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">
              {error}
            </p>
          ) : null}

          {success ? (
            <p className="mb-3 rounded-lg border border-[#7BAE8A]/35 bg-[#EBF4EE] px-3 py-2 text-sm text-[#2d5c3d]">
              ✓ {success}
            </p>
          ) : null}

          <div className="space-y-5">
            {FIELD_GROUPS.map((group, groupIdx) => (
              <React.Fragment key={group.label}>
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">
                    {group.label}
                  </p>
                  <div className="space-y-3">
                    {group.fields.map((field) => (
                      <div key={field} className="flex items-center justify-between gap-4">
                        <p className="text-sm text-[#1A2E22]">
                          {QR_VISIBILITY_LABELS[field]}
                        </p>
                        <button
                          type="button"
                          role="switch"
                          aria-label={QR_VISIBILITY_LABELS[field]}
                          aria-checked={visibility[field]}
                          onClick={() => toggle(field)}
                          disabled={isPending}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#7BAE8A] focus:ring-offset-2 disabled:opacity-60 ${
                            visibility[field] ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                              visibility[field] ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                {groupIdx === 1 ? (
                  <div key="combined-fields">
                    {COMBINED_FIELDS.map((combined) => {
                      const allOn = combined.fields.every((f) => visibility[f])
                      return (
                        <div key={combined.label}>
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">
                            {combined.group}
                          </p>
                          <div className="flex items-center justify-between gap-4">
                            <p className="text-sm text-[#1A2E22]">{combined.label}</p>
                            <button
                              type="button"
                              role="switch"
                              aria-label={combined.label}
                              aria-checked={allOn}
                              onClick={() => toggleCombined(combined.fields)}
                              disabled={isPending}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#7BAE8A] focus:ring-offset-2 disabled:opacity-60 ${
                                allOn ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                                  allOn ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : null}
              </React.Fragment>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
