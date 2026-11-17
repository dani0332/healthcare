'use client';

import { useState } from 'react';
import type { CareProfile } from '@/types/profiles';
import type { ContactCategory, ContactRecord, ContactType, ContactUpsertInput } from '@/types/contacts';
import { CONTACT_CATEGORY_LABELS } from '@/lib/contacts';
import { ThemedSelect } from '@/components/shared/themed-select';

const categories: ContactCategory[] = ['medical', 'care_circle', 'legal', 'general'];

const contactTypes: { value: ContactType; label: string }[] = [
  { value: 'individual', label: 'Individual' },
  { value: 'organization', label: 'Business / Organization' },
];

type ContactFormProps = {
  profiles: CareProfile[];
  initialValues?: ContactRecord | null;
  isSaving?: boolean;
  onCancel: () => void;
  onSubmit: (data: ContactUpsertInput) => Promise<void> | void;
};

export function ContactForm({ profiles, initialValues, isSaving = false, onCancel, onSubmit }: ContactFormProps) {
  const [contactType, setContactType] = useState<ContactType>(initialValues?.contact_type ?? 'individual');
  const [firstName, setFirstName] = useState(initialValues?.first_name ?? '');
  const [lastName, setLastName] = useState(initialValues?.last_name ?? '');
  const [organization, setOrganization] = useState(initialValues?.organization ?? '');
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [category, setCategory] = useState<ContactCategory>(initialValues?.category ?? 'general');
  const [profileId, setProfileId] = useState(initialValues?.profile_id ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? '');
  const [phone, setPhone] = useState(initialValues?.phone ?? '');
  const [phoneAlt, setPhoneAlt] = useState(initialValues?.phone_alt ?? '');
  const [address] = useState(initialValues?.address ?? '');
  const [city, setCity] = useState(initialValues?.city ?? '');
  const [state, setState] = useState(initialValues?.state ?? '');
  const [zip, setZip] = useState(initialValues?.zip ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [isFavorite, setIsFavorite] = useState(initialValues?.is_favorite ?? false);

  const inputClass =
    'min-h-[60px] w-full rounded-[10px] border border-[#DCE8E0] bg-white px-5 py-3 text-sm text-[#26382E] shadow-none outline-none placeholder:text-[#789087] focus:border-[#0B8738] focus:ring-2 focus:ring-[#0B8738]/10';
  const labelClass = 'mb-2 block text-sm font-medium text-[#26382E]';

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isOrganization = contactType === 'organization';

    await onSubmit({
      profileId: profileId || null,
      category,
      contactType,
      // A business has neither. Sending whatever was typed before the type was switched
      // would save a stray personal name against a company.
      firstName: isOrganization ? undefined : firstName,
      lastName: isOrganization ? '' : lastName,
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
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className={labelClass}>Contact type</label>
        <div className="flex flex-wrap gap-2">
          {contactTypes.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setContactType(item.value)}
              className={`inline-flex h-8 items-center rounded-[4px] border px-5 text-xs font-medium transition-colors ${
                contactType === item.value
                  ? 'border-[#0B8738] bg-[#0B8738] text-white'
                  : 'border-[#D6E0DA] bg-white text-[#26382E] hover:border-[#0B8738] hover:bg-[#F3F8F4]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass}>Category</label>
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`inline-flex h-8 items-center rounded-[4px] border px-5 text-xs font-medium transition-colors ${
                category === item ? 'border-[#0B8738] bg-[#0B8738] text-white' : 'border-[#D6E0DA] bg-white text-[#26382E] hover:border-[#0B8738] hover:bg-[#F3F8F4]'
              }`}
            >
              {CONTACT_CATEGORY_LABELS[item]}
            </button>
          ))}
        </div>
      </div>

      {contactType === 'individual' ? (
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
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="contact-organization">
            {contactType === 'organization' ? 'Business / Organization name' : 'Organization'}
            {contactType === 'organization' ? <span className="text-[#b85a2c]"> *</span> : null}
          </label>
          <input
            id="contact-organization"
            className={inputClass}
            value={organization}
            onChange={(event) => setOrganization(event.target.value)}
            placeholder={contactType === 'organization' ? 'e.g. Paramount Landscapers' : 'e.g. Memorial Hospital'}
            required={contactType === 'organization'}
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
          <ThemedSelect
            id="contact-profile"
            ariaLabel="Link to care profile (optional)"
            className={inputClass}
            value={profileId}
            options={[
              { value: '', label: 'No Profile Linked' },
              ...profiles.map((profile) => ({ value: profile.id, label: profile.fullName })),
            ]}
            onChange={setProfileId}
            variant="field"
            chevronVariant="card"
            menuWidth={360}
            disabled={isSaving}
          />
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor="contact-notes">
          Notes
        </label>
        <textarea
          id="contact-notes"
          rows={3}
          className={`${inputClass} min-h-[100px] resize-none py-4`}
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
          className={`relative inline-flex h-8 w-14 shrink-0 rounded-md border border-transparent p-1 transition-colors ${
            isFavorite ? 'bg-[#0B8738]' : 'bg-[#E7F0EA]'
          }`}
        >
          <span className={`inline-block h-6 w-6 transform rounded-[4px] shadow-sm transition duration-200 ${isFavorite ? 'translate-x-6 bg-white' : 'translate-x-0 bg-[#0B8738]'}`} />
        </button>
        <span className="text-sm text-[#789087]">Mark as favorite</span>
      </div>

      <div className="flex flex-col-reverse items-stretch justify-between gap-4 pt-1 sm:flex-row sm:items-center">
        <button type="button" onClick={onCancel} className="min-h-12 rounded-lg border border-[#26382E] bg-white px-7 text-sm font-semibold text-[#26382E] transition hover:bg-[#F3F8F4]">
          Cancel
        </button>
        <button type="submit" disabled={isSaving} className="min-h-12 rounded-lg bg-[#0B8738] px-7 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:opacity-60">
          {isSaving ? 'Saving...' : initialValues?.id ? 'Save Changes' : 'Add Contact'}
        </button>
      </div>
    </form>
  );
}
