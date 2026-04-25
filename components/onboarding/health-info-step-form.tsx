'use client'

import { type FormEvent, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveHealthInfo } from '@/app/actions/onboarding'

type Props = {
  profileId: string
  nextHref: string
  dobLabel: string
  genderLabel: string
}

const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
] as const

const BLOOD_TYPES = ['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

export function HealthInfoStepForm({ profileId, nextHref, dobLabel, genderLabel }: Props) {
  const router = useRouter()
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState<(typeof GENDER_OPTIONS)[number]['value'] | ''>('')
  const [bloodType, setBloodType] = useState<(typeof BLOOD_TYPES)[number]>('unknown')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const today = new Date().toISOString().slice(0, 10)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await saveHealthInfo(profileId, {
        dateOfBirth: dateOfBirth || undefined,
        gender: (gender || undefined) as
          | 'male'
          | 'female'
          | 'non-binary'
          | 'prefer_not_to_say'
          | undefined,
        bloodType,
      })
      if ('error' in res) {
        setError(res.error)
        return
      }
      router.push(nextHref)
      router.refresh()
    })
  }

  return (
    <form id="onboarding-health-info-form" onSubmit={onSubmit} className="space-y-5">
      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
          {error}
        </p>
      ) : null}

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-health-dob">
          {dobLabel}
        </label>
        <input
          id="ob-health-dob"
          type="date"
          max={today}
          value={dateOfBirth}
          onChange={(e) => setDateOfBirth(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
        />
      </div>

      <div>
        <p className="mb-2 block text-sm font-medium text-[#2d4a38]">{genderLabel}</p>
        <div className="flex flex-wrap gap-2">
          {GENDER_OPTIONS.map((opt) => {
            const selected = gender === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setGender(opt.value)}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  selected
                    ? 'bg-[#7BAE8A] text-white'
                    : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-health-blood">
          Blood type
        </label>
        <select
          id="ob-health-blood"
          value={bloodType}
          onChange={(e) => setBloodType(e.target.value as (typeof BLOOD_TYPES)[number])}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
        >
          <option value="unknown">Unknown</option>
          <option value="A+">A+</option>
          <option value="A-">A-</option>
          <option value="B+">B+</option>
          <option value="B-">B-</option>
          <option value="AB+">AB+</option>
          <option value="AB-">AB-</option>
          <option value="O+">O+</option>
          <option value="O-">O-</option>
        </select>
      </div>

      {isPending ? <p className="text-sm text-[#8A9A8D]">Saving health info...</p> : null}
    </form>
  )
}
