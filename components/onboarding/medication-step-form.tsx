'use client'

import { type FormEvent, useState, useTransition } from 'react'
import { createMedicationOnboarding } from '@/app/actions/onboarding'
import { MedicationNameInput } from '@/components/medications/medication-name-input'
import Link from 'next/link'

type Props = {
  profileId: string
}

const FREQUENCY_OPTIONS = [
  '',
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Every morning',
  'Every evening',
  'As needed',
] as const

export function OnboardingMedicationStepForm({ profileId }: Props) {
  const [name, setName] = useState('')
  const [dosage, setDosage] = useState('')
  const [frequency, setFrequency] = useState('')
  const [refillDate, setRefillDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    startTransition(async () => {
      const result = await createMedicationOnboarding({
        profileId,
        name,
        dosage,
        frequency,
        refillDate,
      })
      if (result?.error) setError(result.error)
    })
  }

  return (
    <form id="onboarding-medication-form" onSubmit={onSubmit} className="space-y-4">
      {error ? <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p> : null}

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-med-name">Medication name *</label>
        <MedicationNameInput
          id="ob-med-name"
          name={name}
          onChange={setName}
          disabled={isPending}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-med-dosage">Dosage</label>
          <input
            id="ob-med-dosage"
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
            placeholder="e.g. 500mg"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-med-frequency">Frequency</label>
          <select
            id="ob-med-frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          >
            {FREQUENCY_OPTIONS.map((option) => (
              <option key={option || 'empty'} value={option}>
                {option || 'Select...'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-med-refill">Refill date</label>
        <input
          id="ob-med-refill"
          type="date"
          value={refillDate}
          onChange={(e) => setRefillDate(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
        />
      </div>

      {isPending ? <p className="text-sm text-[#8A9A8D]">Saving medication...</p> : null}

      <p className="pt-2 text-xs text-[#8A9A8D]">
        Moving from another app?{' '}
        <Link
          href={`/medications/import?profileId=${encodeURIComponent(profileId)}`}
          className="font-semibold text-[#45785A] hover:underline"
        >
          Import from another app
        </Link>
      </p>
    </form>
  )
}
