'use client';

import { useState } from 'react';
import type { CareProfile } from '@/types/profiles';
import type { ContactCategory, ContactRecord, ContactUpsertInput } from '@/types/contacts';
import { CONTACT_CATEGORY_LABELS } from '@/lib/contacts';

const categories: ContactCategory[] = ['medical', 'care_circle', 'legal', 'general'];

type ContactFormProps = {
  profiles: CareProfile[];
  initialValues?: ContactRecord | null;
  isSaving?: boolean;
  onCancel: () => void;
  onSubmit: (data: ContactUpsertInput) => Promise<void> | void;
};

export function ContactForm({ profiles, initialValues, isSaving = false, onCancel, onSubmit }: ContactFormProps) {
  const [firstName, setFirstName] = useState(initialValues?.first_name ?? '');
  const [lastName, setLastName] = useState(initialValues?.last_name ?? '');
  const [organization, setOrganization] = useState(initialValues?.organization ?? '');
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [category, setCategory] = useState<ContactCategory>(initialValues?.category ?? 'general');
  const [profileId, setProfileId] = useState(initialValues?.profile_id ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? '');
  const [phone, setPhone] = useState(initialValues?.phone ?? '');
  const [phoneAlt, setPhoneAlt] = useState(initialValues?.phone_alt ?? '');
  const [address, setAddress] = useState(initialValues?.address ?? '');
  const [city, setCity] = useState(initialValues?.city ?? '');
  const [state, setState] = useState(initialValues?.state ?? '');
  const [zip, setZip] = useState(initialValues?.zip ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [isFavorite, setIsFavorite] = useState(initialValues?.is_favorite ?? false);

  const inputClass =
    'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]';

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({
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
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className={labelClass}>Category</label>
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                category === item ? 'bg-[#7BAE8A] text-white' : 'border border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
              }`}
            >
              {CONTACT_CATEGORY_LABELS[item]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="contact-first-name">
            First name <span className="text-[#b85a2c]">*</span>
          </label>
          <input
            id="contact-first-name"
            className={inputClass}
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            placeholder="First name"
            required
            disabled={isSaving}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="contact-last-name">
            Last name
          </label>
          <input
            id="contact-last-name"
            className={inputClass}
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            placeholder="Last name"
            disabled={isSaving}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="contact-organization">
            Organization
          </label>
          <input
            id="contact-organization"
            className={inputClass}
            value={organization}
            onChange={(event) => setOrganization(event.target.value)}
            placeholder="e.g. Memorial Hospital"
            disabled={isSaving}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="contact-title">
            Title / Role
          </label>
          <input
            id="contact-title"
            className={inputClass}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Cardiologist"
            disabled={isSaving}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="contact-phone">
            Phone
          </label>
          <input
            id="contact-phone"
            className={inputClass}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="(555) 123-4567"
            disabled={isSaving}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="contact-phone-alt">
            Alt phone
          </label>
          <input
            id="contact-phone-alt"
            className={inputClass}
            value={phoneAlt}
            onChange={(event) => setPhoneAlt(event.target.value)}
            placeholder="(555) 987-6543"
            disabled={isSaving}
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="contact-email">
          Email
        </label>
        <input
          id="contact-email"
          type="email"
          className={inputClass}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@example.com"
          disabled={isSaving}
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="contact-address">
          Street address
        </label>
        <input
          id="contact-address"
          className={inputClass}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="123 Main St"
          disabled={isSaving}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="contact-city">
            City
          </label>
          <input id="contact-city" className={inputClass} value={city} onChange={(event) => setCity(event.target.value)} placeholder="City" disabled={isSaving} />
        </div>
        <div>
          <label className={labelClass} htmlFor="contact-state">
            State
          </label>
          <input id="contact-state" className={inputClass} value={state} onChange={(event) => setState(event.target.value)} placeholder="NY" disabled={isSaving} />
        </div>
        <div>
          <label className={labelClass} htmlFor="contact-zip">
            ZIP
          </label>
          <input id="contact-zip" className={inputClass} value={zip} onChange={(event) => setZip(event.target.value)} placeholder="10001" disabled={isSaving} />
        </div>
      </div>

      {profiles.length > 0 ? (
        <div>
          <label className={labelClass} htmlFor="contact-profile">
            Link to care profile (optional)
          </label>
          <select
            id="contact-profile"
            className={inputClass}
            value={profileId}
            onChange={(event) => setProfileId(event.target.value)}
            disabled={isSaving}
          >
            <option value="">No profile linked</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.fullName}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor="contact-notes">
          Notes
        </label>
        <textarea
          id="contact-notes"
          rows={3}
          className={inputClass}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Any additional notes about this contact..."
          disabled={isSaving}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-label="Mark as favorite"
          aria-checked={isFavorite}
          onClick={() => setIsFavorite((value) => !value)}
          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
            isFavorite ? 'bg-[#E8B86D]' : 'bg-[#E8E0D8]'
          }`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${isFavorite ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
        <span className="text-sm text-[#5C6D5F]">Mark as favorite</span>
      </div>

      <div className="flex justify-end gap-3 border-t border-[#E8E0D8] pt-4">
        <button type="button" onClick={onCancel} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8]">
          Cancel
        </button>
        <button type="submit" disabled={isSaving} className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60">
          {isSaving ? 'Saving...' : initialValues?.id ? 'Save changes' : 'Add contact'}
        </button>
      </div>
    </form>
  );
}
