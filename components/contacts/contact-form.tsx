'use client'

import { useState, useTransition } from 'react'
import {
  type ContactRow,
  type UpsertContactInput,
  upsertContact,
} from '@/app/actions/contacts'
import { type ContactCategory, CATEGORY_LABELS } from '@/lib/contacts-utils'

type Props = {
  profiles: { id: string; full_name: string }[]
  initialValues?: Partial<ContactRow>
  onSaved: (id: string) => void
  onCancel: () => void
}

const CATEGORIES: ContactCategory[] = ['medical', 'care_circle', 'legal', 'general']

export function ContactForm({ profiles, initialValues, onSaved, onCancel }: Props) {
  const [firstName, setFirstName] = useState(initialValues?.first_name ?? '')
  const [lastName, setLastName] = useState(initialValues?.last_name ?? '')
  const [organization, setOrganization] = useState(initialValues?.organization ?? '')
  const [title, setTitle] = useState(initialValues?.title ?? '')
  const [category, setCategory] = useState<ContactCategory>(initialValues?.category ?? 'general')
  const [profileId, setProfileId] = useState(initialValues?.profile_id ?? '')
  const [email, setEmail] = useState(initialValues?.email ?? '')
  const [phone, setPhone] = useState(initialValues?.phone ?? '')
  const [phoneAlt, setPhoneAlt] = useState(initialValues?.phone_alt ?? '')
  const [address, setAddress] = useState(initialValues?.address ?? '')
  const [city, setCity] = useState(initialValues?.city ?? '')
  const [state, setState] = useState(initialValues?.state ?? '')
  const [zip, setZip] = useState(initialValues?.zip ?? '')
  const [notes, setNotes] = useState(initialValues?.notes ?? '')
  const [isFavorite, setIsFavorite] = useState(initialValues?.is_favorite ?? false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const inputClass = 'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const input: UpsertContactInput = {
      id: initialValues?.id,
      profileId: profileId || null,
      category,
      firstName,
      lastName,
      organization,
      title,
      email,
      phone,
      phoneAlt,
      address,
      city,
      state,
      zip,
      notes,
      isFavorite,
    }
    startTransition(async () => {
      const res = await upsertContact(input)
      if (res.error) { setError(res.error); return }
      onSaved(res.id!)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <p role="alert" className="rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
      ) : null}

      {/* Category */}
      <div>
        <label className={labelClass}>Category</label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                category === cat
                  ? 'bg-[#7BAE8A] text-white'
                  : 'border border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Name */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="c-first">First name <span className="text-[#b85a2c]">*</span></label>
          <input id="c-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} placeholder="First name" required disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="c-last">Last name</label>
          <input id="c-last" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} placeholder="Last name" disabled={isPending} />
        </div>
      </div>

      {/* Organization & Title */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="c-org">Organization</label>
          <input id="c-org" value={organization} onChange={(e) => setOrganization(e.target.value)} className={inputClass} placeholder="e.g. Memorial Hospital" disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="c-title">Title / Role</label>
          <input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="e.g. Cardiologist" disabled={isPending} />
        </div>
      </div>

      {/* Contact info */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="c-phone">Phone</label>
          <input id="c-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="(555) 123-4567" disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="c-phone-alt">Alt phone</label>
          <input id="c-phone-alt" type="tel" value={phoneAlt} onChange={(e) => setPhoneAlt(e.target.value)} className={inputClass} placeholder="(555) 987-6543" disabled={isPending} />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="c-email">Email</label>
        <input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="name@example.com" disabled={isPending} />
      </div>

      {/* Address */}
      <div>
        <label className={labelClass} htmlFor="c-address">Street address</label>
        <input id="c-address" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} placeholder="123 Main St" disabled={isPending} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className={labelClass} htmlFor="c-city">City</label>
          <input id="c-city" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} placeholder="City" disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="c-state">State</label>
          <input id="c-state" value={state} onChange={(e) => setState(e.target.value)} className={inputClass} placeholder="NY" disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="c-zip">ZIP</label>
          <input id="c-zip" value={zip} onChange={(e) => setZip(e.target.value)} className={inputClass} placeholder="10001" disabled={isPending} />
        </div>
      </div>

      {/* Link to profile */}
      {profiles.length > 0 ? (
        <div>
          <label className={labelClass} htmlFor="c-profile">Link to care profile (optional)</label>
          <select id="c-profile" value={profileId} onChange={(e) => setProfileId(e.target.value)} className={inputClass} disabled={isPending}>
            <option value="">No profile linked</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.full_name}</option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Notes */}
      <div>
        <label className={labelClass} htmlFor="c-notes">Notes</label>
        <textarea id="c-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="Any additional notes about this contact..." disabled={isPending} />
      </div>

      {/* Favorite */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-label="Mark as favorite"
          aria-checked={isFavorite}
          onClick={() => setIsFavorite((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${isFavorite ? 'bg-[#E8B86D]' : 'bg-[#E8E0D8]'}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${isFavorite ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
        <span className="text-sm text-[#5C6D5F]">Mark as favorite</span>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-3 border-t border-[#E8E0D8] pt-4">
        <button type="button" onClick={onCancel} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8]">
          Cancel
        </button>
        <button type="submit" disabled={isPending} className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60">
          {isPending ? 'Saving...' : initialValues?.id ? 'Save changes' : 'Add contact'}
        </button>
      </div>
    </form>
  )
}
