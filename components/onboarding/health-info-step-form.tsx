'use client'

import { type FormEvent, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveHealthInfo } from '@/app/actions/onboarding'

type Props = {
  profileId: string
  nextHref: string
  dobLabel: string
  genderLabel: string
  mode: 'self' | 'caregiver'
  profileFirstName?: string
}

const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
] as const

const BLOOD_TYPES = ['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

export function HealthInfoStepForm({
  profileId,
  nextHref,
  dobLabel,
  genderLabel,
  mode,
  profileFirstName,
}: Props) {
  const router = useRouter()
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState<(typeof GENDER_OPTIONS)[number]['value'] | ''>('')
  const [bloodType, setBloodType] = useState<(typeof BLOOD_TYPES)[number]>('unknown')
  const [zipCode, setZipCode] = useState('')
  const [careSituation, setCareSituation] = useState<
    'independent' | 'family' | 'professional' | 'facility' | ''
  >('')
  const [zipError, setZipError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const today = new Date().toISOString().slice(0, 10)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setZipError(null)
    const zip = zipCode.trim()
    if (zip && !/^\d{5}$/.test(zip)) {
      setZipError('Please enter a valid 5-digit ZIP code.')
      return
    }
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
        zipCode: zip || undefined,
        careSituation:
          (careSituation || undefined) as
            | 'independent'
            | 'family'
            | 'professional'
            | 'facility'
            | undefined,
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

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-health-zip">
          ZIP code
        </label>
        <p className="mb-2 text-xs text-[#5C6D5F]">
          Used to find local resources and providers near you. Optional.
        </p>
        <input
          id="ob-health-zip"
          type="text"
          inputMode="numeric"
          maxLength={5}
          pattern="\d{5}"
          value={zipCode}
          onChange={(e) => {
            setZipCode(e.target.value)
            if (zipError) setZipError(null)
          }}
          placeholder="e.g. 90210"
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
        />
        {zipError ? <p className="mt-1 text-xs text-[#A32D2D]">{zipError}</p> : null}
      </div>

      {mode === 'caregiver' ? (
        <div>
          <p className="mb-1 block text-sm font-medium text-[#2d4a38]">
            How is {profileFirstName?.trim() || 'your loved one'} currently being cared for?
          </p>
          <p className="mb-2 text-xs text-[#5C6D5F]">
            Helps us tailor features and suggestions for your situation.
          </p>
          <div className="space-y-2">
            {[
              {
                value: 'independent',
                label: 'Manages daily health independently with some support',
              },
              {
                value: 'family',
                label: 'Primarily cared for by a family member or friend',
              },
              {
                value: 'professional',
                label: 'Has a professional caregiver or home health aide',
              },
              {
                value: 'facility',
                label: 'Lives in an assisted living or care facility',
              },
            ].map((opt) => {
              const checked = careSituation === opt.value
              return (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
                    checked
                      ? 'border-[#7BAE8A] bg-[#F3EEE8] text-[#1A2E22]'
                      : 'border-[#E8E0D8] bg-white text-[#5C6D5F]'
                  }`}
                >
                  <input
                    type="radio"
                    name="careSituation"
                    value={opt.value}
                    checked={checked}
                    onChange={(e) =>
                      setCareSituation(
                        e.target.value as 'independent' | 'family' | 'professional' | 'facility',
                      )
                    }
                    className="mt-0.5 h-4 w-4 accent-[#7BAE8A]"
                  />
                  <span>{opt.label}</span>
                </label>
              )
            })}
          </div>
        </div>
      ) : null}

      {isPending ? <p className="text-sm text-[#8A9A8D]">Saving health info...</p> : null}
    </form>
  )
}
