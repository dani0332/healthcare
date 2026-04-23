'use client'

import { type FormEvent, useCallback, useState, useTransition } from 'react'
import { createCareProfileOnboarding } from '@/app/actions/onboarding'

const BLOOD_TYPES = ['', 'Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

type TagFieldProps = {
  label: string
  tags: string[]
  onAdd: (value: string) => void
  onRemove: (index: number) => void
  placeholder: string
}

function TagField({ label, tags, onAdd, onRemove, placeholder }: TagFieldProps) {
  const [draft, setDraft] = useState('')
  const fieldId = `tag-field-${label.toLowerCase().replace(/\s+/g, '-')}`

  const commit = useCallback(() => {
    const value = draft.trim()
    if (!value) return
    onAdd(value)
    setDraft('')
  }, [draft, onAdd])

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={fieldId}>{label}</label>
      <div className="flex gap-2">
        <input
          id={fieldId}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }
          }}
          className="min-w-0 flex-1 rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={commit}
          className="rounded-lg bg-[#7BAE8A] px-3 py-2 text-sm font-medium text-white transition-all duration-200 hover:bg-[#4A7A5C]"
        >
          Add
        </button>
      </div>
      {tags.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {tags.map((tag, index) => (
            <span key={`${tag}-${index}`} className="inline-flex items-center gap-1 rounded-full border border-[#7BAE8A]/35 bg-[#EBF4EE] px-3 py-1 text-xs text-[#2d4a38]">
              {tag}
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="rounded-full p-0.5 text-[#5c6d5f] hover:bg-[#7BAE8A]/20"
                aria-label={`Remove ${tag}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function OnboardingProfileStepForm() {
  const [fullName, setFullName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [bloodType, setBloodType] = useState('')
  const [medicalConditions, setMedicalConditions] = useState<string[]>([])
  const [allergies, setAllergies] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    startTransition(async () => {
      const result = await createCareProfileOnboarding({
        fullName,
        dateOfBirth,
        bloodType,
        medicalConditions,
        allergies,
        notes,
      })
      if (result?.error) setError(result.error)
    })
  }

  return (
    <form id="onboarding-profile-form" onSubmit={onSubmit} className="space-y-4">
      {error ? <p role="alert" className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p> : null}

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-full-name">Full name *</label>
        <input
          id="ob-full-name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          placeholder="e.g. Eleanor Patterson"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-dob">Date of birth</label>
          <input
            id="ob-dob"
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-blood">Blood type</label>
          <select
            id="ob-blood"
            value={bloodType}
            onChange={(e) => setBloodType(e.target.value)}
            className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          >
            {BLOOD_TYPES.map((type) => (
              <option key={type || 'empty'} value={type}>
                {type || 'Select...'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <TagField
        label="Medical conditions"
        tags={medicalConditions}
        onAdd={(value) => setMedicalConditions((prev) => (prev.includes(value) ? prev : [...prev, value]))}
        onRemove={(index) => setMedicalConditions((prev) => prev.filter((_, i) => i !== index))}
        placeholder="e.g. Diabetes"
      />

      <TagField
        label="Allergies"
        tags={allergies}
        onAdd={(value) => setAllergies((prev) => (prev.includes(value) ? prev : [...prev, value]))}
        onRemove={(index) => setAllergies((prev) => prev.filter((_, i) => i !== index))}
        placeholder="e.g. Penicillin"
      />

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ob-notes">Notes</label>
        <textarea
          id="ob-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          placeholder="Anything caregivers should know"
        />
      </div>

      {isPending ? <p className="text-sm text-[#8A9A8D]">Saving profile...</p> : null}
    </form>
  )
}
