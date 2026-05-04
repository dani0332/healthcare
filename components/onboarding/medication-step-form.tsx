'use client'

import { type FormEvent, useState, useTransition } from 'react'
import { createMedicationOnboarding } from '@/app/actions/onboarding'
import { MedicationNameInput } from '@/components/medications/medication-name-input'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Props = {
  profileId: string
  nextHref: string
}

type MedicationDraft = {
  name: string
  dosage: string
  frequency: string
}

const FREQUENCY_OPTIONS = [
  '',
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Four times daily',
  'Every 8 hours',
  'Every 6 hours',
  'As needed',
  'Weekly',
  'Monthly',
] as const

const MAX_MEDICATIONS = 5
const EMPTY_MEDICATION: MedicationDraft = {
  name: '',
  dosage: '',
  frequency: '',
}

export function OnboardingMedicationStepForm({ profileId, nextHref }: Props) {
  const router = useRouter()
  const [medications, setMedications] = useState<MedicationDraft[]>([{ ...EMPTY_MEDICATION }])
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, startTransition] = useTransition()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const toSubmit = medications
      .map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage.trim(),
        frequency: m.frequency.trim(),
      }))
      .filter((m) => m.name)

    startTransition(async () => {
      for (const med of toSubmit) {
        const result = await createMedicationOnboarding({
          profileId,
          name: med.name,
          dosage: med.dosage,
          frequency: med.frequency,
          refillDate: '',
        })
        if ('error' in result) {
          setError(result.error)
          return
        }
      }
      router.push(nextHref)
      router.refresh()
    })
  }

  return (
    <form id="onboarding-medication-form" onSubmit={onSubmit} className="space-y-4">
      {error ? <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p> : null}

      {medications.map((medication, index) => (
        <article key={index} className="rounded-xl border border-[#E8E0D8] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium text-[#1A2E22]">Medication {index + 1}</p>
            {medications.length > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setMedications((prev) => prev.filter((_, i) => i !== index))
                }}
                className="text-[#5C6D5F] transition-colors hover:text-red-400"
                aria-label={`Remove medication ${index + 1}`}
              >
                ×
              </button>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={`ob-med-name-${index}`}>
              Medication name
            </label>
            <MedicationNameInput
              id={`ob-med-name-${index}`}
              name={medication.name}
              onChange={(value) => {
                setMedications((prev) =>
                  prev.map((item, i) => (i === index ? { ...item, name: value } : item)),
                )
              }}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
            />
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={`ob-med-dosage-${index}`}>
                Dosage
              </label>
              <input
                id={`ob-med-dosage-${index}`}
                value={medication.dosage}
                onChange={(e) => {
                  const value = e.target.value
                  setMedications((prev) =>
                    prev.map((item, i) => (i === index ? { ...item, dosage: value } : item)),
                  )
                }}
                className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                placeholder="e.g. 500mg"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={`ob-med-frequency-${index}`}>
                Frequency
              </label>
              <select
                id={`ob-med-frequency-${index}`}
                value={medication.frequency}
                onChange={(e) => {
                  const value = e.target.value
                  setMedications((prev) =>
                    prev.map((item, i) => (i === index ? { ...item, frequency: value } : item)),
                  )
                }}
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
        </article>
      ))}

      {medications.length < MAX_MEDICATIONS ? (
        <button
          type="button"
          onClick={() => setMedications((prev) => [...prev, { ...EMPTY_MEDICATION }])}
          className="text-sm text-[#4A7A5C] transition-colors hover:text-[#1A2E22]"
        >
          + Add another medication
        </button>
      ) : null}

      {medications.length > 1 ? (
        <p className="text-xs text-[#5C6D5F]">
          {medications.length} of 5 medications added
        </p>
      ) : null}

      {isSubmitting ? <p className="text-sm text-[#8A9A8D]">Saving medications...</p> : null}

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
