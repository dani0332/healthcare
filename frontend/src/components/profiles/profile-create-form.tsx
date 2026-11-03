'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/analytics';
import { useCreateProfileMutation } from '@/store/api/profilesApi';
import { profileRoutes } from '@/lib/routes';
import {
  bloodTypeOptions,
  careSituationOptions,
  profileGenderOptions,
  profileRelationshipOptions,
} from '@/lib/profiles';
import { ProfileTagInput } from './profile-tag-input';
import type { BloodType, CareProfileEmergencyContact, CareProfileGender, CareProfileRelationship, CareSituation } from '@/types/profiles';
import { usePlanLimit } from '@/components/subscription/plan-limit-dialog';

const fieldClass =
  'w-full rounded-lg border border-[#DCE8E0] bg-white px-3 py-3 text-sm text-[#20362C] outline-none placeholder:text-[#789087] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15';
const selectClass = `${fieldClass} appearance-none pr-10`;

function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6D5F]"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

type SectionTitleProps = {
  title: string;
  description?: string;
};

function SectionTitle({ title, description }: SectionTitleProps) {
  return (
    <div>
      <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#1A2E22]">{title}</h3>
      {description ? <p className="mt-1 text-sm leading-6 text-[#789087]">{description}</p> : null}
    </div>
  );
}

function cleanEmergencyContacts(contacts: CareProfileEmergencyContact[]) {
  return contacts
    .map((contact) => ({
      name: contact.name.trim(),
      phone: contact.phone.trim(),
      relationship: contact.relationship?.trim() || undefined,
    }))
    .filter((contact) => contact.name && contact.phone);
}

/**
 * Today, as the date input wants it.
 *
 * Built from local parts rather than `toISOString()`, which converts to UTC first and would
 * offer tomorrow to anyone east of Greenwich in the evening.
 */
function todayForDateInput() {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * A date of birth that could belong to a living person.
 *
 * Mirrors the server's rule so the two cannot disagree: no future dates, nothing before
 * 1900, and no impossible day such as 31 February — which `new Date` would otherwise roll
 * forward into March rather than reject.
 */
function validateDateOfBirth(value: string): string | null {
  if (!value) return null;
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return 'Enter a date of birth as YYYY-MM-DD.';

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'That is not a real date.';
  if (parsed.toISOString().slice(0, 10) !== value) return 'That is not a real date.';

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (parsed.getTime() > todayUtc) return 'Date of birth cannot be in the future.';
  if (parsed.getUTCFullYear() < 1900) return 'Enter a date of birth from 1900 onwards.';

  return null;
}

export function ProfileCreateForm() {
  const planLimit = usePlanLimit();
  const router = useRouter();
  const [createProfile, { isLoading }] = useCreateProfileMutation();
  const [fullName, setFullName] = useState('');
  const [isSelf, setIsSelf] = useState(true);
  const [relationship, setRelationship] = useState<CareProfileRelationship>('self');
  const [gender, setGender] = useState<CareProfileGender>('prefer_not_to_say');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [dobError, setDobError] = useState<string | null>(null);
  const [bloodType, setBloodType] = useState<BloodType>('unknown');
  const [zipCode, setZipCode] = useState('');
  const [careSituation, setCareSituation] = useState<CareSituation>('family');
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState('');
  const [preferredHospitalName, setPreferredHospitalName] = useState('');
  const [preferredHospitalLocation, setPreferredHospitalLocation] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('');
  const [additionalEmergencyContacts, setAdditionalEmergencyContacts] = useState<CareProfileEmergencyContact[]>([]);
  const [primaryCareDoctor, setPrimaryCareDoctor] = useState('');
  const [primaryCareDoctorPhone, setPrimaryCareDoctorPhone] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState('');
  const [pinnedNotes, setPinnedNotes] = useState('');
  const [zipError, setZipError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setZipError(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      toast.error('Please enter a full name.');
      return;
    }

    const trimmedZip = zipCode.trim();
    if (trimmedZip && !/^\d{5}$/.test(trimmedZip)) {
      setZipError('Please enter a valid 5-digit ZIP code.');
      return;
    }

    // Checked here as well as on the server, so the field highlights without a round trip.
    // `max` on a date input constrains the picker but does not stop a date being typed,
    // which is how a 2027 birth date reached the save button.
    const nextDobError = validateDateOfBirth(dateOfBirth);
    if (nextDobError) {
      setDobError(nextDobError);
      toast.error(nextDobError);
      document.getElementById('dob')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('dob')?.focus({ preventScroll: true });
      return;
    }
    setDobError(null);

    try {
      const profile = await createProfile({
        fullName: trimmedName,
        isSelf,
        relationship: isSelf ? 'self' : relationship,
        gender,
        dateOfBirth: dateOfBirth || undefined,
        bloodType,
        zipCode: trimmedZip || undefined,
        careSituation,
        medicalConditions,
        allergies,
        notes: notes.trim() || undefined,
        emergencyContactName: emergencyContactName.trim() || undefined,
        emergencyContactPhone: emergencyContactPhone.trim() || undefined,
        emergencyContactRelationship: emergencyContactRelationship.trim() || undefined,
        preferredHospitalName: preferredHospitalName.trim() || undefined,
        preferredHospitalLocation: preferredHospitalLocation.trim() || undefined,
        preferredLanguage: preferredLanguage.trim() || undefined,
        additionalEmergencyContacts: cleanEmergencyContacts(additionalEmergencyContacts),
        primaryCareDoctor: primaryCareDoctor.trim() || undefined,
        primaryCareDoctorPhone: primaryCareDoctorPhone.trim() || undefined,
        insuranceProvider: insuranceProvider.trim() || undefined,
        insurancePolicyNumber: insurancePolicyNumber.trim() || undefined,
        pinnedNotes: pinnedNotes.trim() || undefined,
      }).unwrap();

      // The relationship kind, not the relationship: "parent" tells us how Welluna is used,
      // while the person's details are theirs.
      trackEvent('care_profile_created', { relationship_kind: isSelf ? 'self' : relationship });
      toast.success('Care profile created.');
      router.push(profileRoutes.edit(profile.id));
    } catch (error) {
      // A plan limit is not an error — it is the product working as sold, and the moment
      // someone is most likely to upgrade. The dialog handles it; a red toast would say
      // "something broke" about the one refusal that should say "here is what you get".
      if (planLimit.handle(error)) {
        return;
      }

      toast.error(error instanceof Error ? error.message : 'Could not create profile.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle
          title="Basic details"
          description="Create a profile for the person you are caring for. You can refine everything later."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="fullName">
              Full name
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className={fieldClass}
              placeholder="e.g. Jordan Lee"
              autoComplete="name"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="dob">
              Date of birth
            </label>
            <input
              id="dob"
              type="date"
              max={todayForDateInput()}
              min="1900-01-01"
              aria-invalid={Boolean(dobError)}
              aria-describedby={dobError ? 'dob-error' : undefined}
              value={dateOfBirth}
              onChange={(event) => {
                setDateOfBirth(event.target.value);
                if (dobError) setDobError(null);
              }}
              className={`${fieldClass} ${dobError ? 'border-[#c45c4a] ring-2 ring-[#c45c4a]/20' : ''}`}
            />
            {dobError ? (
              <p id="dob-error" role="alert" className="mt-1.5 text-xs font-medium text-[#9B4336]">
                {dobError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 block text-sm font-medium text-[#20362C]">Is this profile for you?</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsSelf(true);
                  setRelationship('self');
                }}
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  isSelf ? 'bg-[#108135] text-white' : 'border border-[#DCE8E0] bg-white text-[#5C6D5F] hover:bg-[#F1F8F3]'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSelf(false);
                  setRelationship('other');
                }}
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  !isSelf ? 'bg-[#108135] text-white' : 'border border-[#DCE8E0] bg-white text-[#5C6D5F] hover:bg-[#F1F8F3]'
                }`}
              >
                No, this is someone I care for
              </button>
            </div>
          </div>

          <div>
            <p className="mb-2 block text-sm font-medium text-[#20362C]">Biological sex</p>
            <div className="flex flex-wrap gap-2">
              {profileGenderOptions.map((option) => {
                const selected = gender === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setGender(option.value)}
                    className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                      selected
                        ? 'bg-[#108135] text-white'
                        : 'border border-[#DCE8E0] bg-white text-[#5C6D5F] hover:bg-[#F1F8F3]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {!isSelf ? (
          <div>
            <p className="mb-2 block text-sm font-medium text-[#20362C]">Relationship</p>
            <div className="relative">
              <select
                value={relationship}
                onChange={(event) => setRelationship(event.target.value as CareProfileRelationship)}
                className={selectClass}
              >
                {profileRelationshipOptions
                  .filter((option) => option.value !== 'self')
                  .map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
              </select>
              <SelectChevron />
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="bloodType">
              Blood type
            </label>
            <div className="relative">
              <select
                id="bloodType"
                value={bloodType}
                onChange={(event) => setBloodType(event.target.value as BloodType)}
                className={selectClass}
              >
                {bloodTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="zipCode">
              ZIP code
            </label>
            <input
              id="zipCode"
              value={zipCode}
              onChange={(event) => {
                setZipCode(event.target.value);
                if (zipError) setZipError(null);
              }}
              className={fieldClass}
              placeholder="e.g. 90210"
              maxLength={5}
              inputMode="numeric"
            />
            {zipError ? <p className="mt-1 text-xs text-[#7A3D32]">{zipError}</p> : null}
          </div>
        </div>

        <div>
          <p className="mb-2 block text-sm font-medium text-[#20362C]">Care situation</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {careSituationOptions.map((option) => {
              const selected = careSituation === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setCareSituation(option.value)}
                className={`rounded-lg border px-4 py-3 text-left text-sm transition ${
                    selected
                      ? 'border-[#108135] bg-[#108135] font-semibold text-white'
                      : 'border-[#DCE8E0] bg-white text-[#5C6D5F] hover:border-[#8CBD99] hover:bg-[#F1F8F3]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Health information" description="Track the context that matters most for care coordination." />

        <ProfileTagInput
          label="Medical conditions"
          description="Add one condition at a time."
          values={medicalConditions}
          onChange={setMedicalConditions}
          placeholder="e.g. Type 2 diabetes"
          accentClassName="bg-[#108135]"
          variant="theme"
        />

        <ProfileTagInput
          label="Allergies"
          description="Add each allergy as a separate tag."
          values={allergies}
          onChange={setAllergies}
          placeholder="e.g. Penicillin"
          accentClassName="bg-[#108135]"
          variant="theme"
        />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="notes">
            Notes
          </label>
          <textarea
            id="notes"
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={fieldClass}
            placeholder="Anything else caregivers should know..."
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle
          title="LunaTag™ details"
          description="These details are shown on LunaTag™ when the related visibility toggles are enabled."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="ecName">
              Contact name
            </label>
            <input
              id="ecName"
              value={emergencyContactName}
              onChange={(event) => setEmergencyContactName(event.target.value)}
              className={fieldClass}
              placeholder="e.g. Jane Smith"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="ecPhone">
              Contact phone
            </label>
            <input
              id="ecPhone"
              type="tel"
              value={emergencyContactPhone}
              onChange={(event) => setEmergencyContactPhone(event.target.value)}
              className={fieldClass}
              placeholder="e.g. (555) 123-4567"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="ecRel">
              Relationship
            </label>
            <input
              id="ecRel"
              value={emergencyContactRelationship}
              onChange={(event) => setEmergencyContactRelationship(event.target.value)}
              className={fieldClass}
              placeholder="e.g. Daughter"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="preferredHospitalName">
              Preferred hospital name
            </label>
            <input
              id="preferredHospitalName"
              value={preferredHospitalName}
              onChange={(event) => setPreferredHospitalName(event.target.value)}
              className={fieldClass}
              placeholder="e.g. Northside Medical Center"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="preferredHospitalLocation">
              Preferred hospital location
            </label>
            <input
              id="preferredHospitalLocation"
              value={preferredHospitalLocation}
              onChange={(event) => setPreferredHospitalLocation(event.target.value)}
              className={fieldClass}
              placeholder="e.g. 123 Main St, Austin, TX"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="preferredLanguage">
              Preferred language
            </label>
            <input
              id="preferredLanguage"
              value={preferredLanguage}
              onChange={(event) => setPreferredLanguage(event.target.value)}
              className={fieldClass}
              placeholder="e.g. English"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE8E0] bg-[#F1F8F3] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#20362C]">Additional emergency contacts</p>
              <p className="mt-1 text-xs text-[#789087]">Add a second emergency number or more if first responders need alternates.</p>
            </div>
            <button
              type="button"
              onClick={() => setAdditionalEmergencyContacts((current) => [...current, { name: '', phone: '', relationship: '' }])}
              className="rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
            >
              Add contact
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {additionalEmergencyContacts.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#BFDCC7] bg-white px-4 py-3 text-sm text-[#789087]">
                No additional contacts yet.
              </p>
            ) : (
              additionalEmergencyContacts.map((contact, index) => (
                <div key={index} className="grid gap-3 rounded-lg border border-[#DCE8E0] bg-white p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <input
                    value={contact.name}
                    onChange={(event) =>
                      setAdditionalEmergencyContacts((current) =>
                        current.map((item, itemIndex) => (itemIndex === index ? { ...item, name: event.target.value } : item)),
                      )
                    }
                    className={fieldClass}
                    placeholder="Contact name"
                  />
                  <input
                    value={contact.phone}
                    onChange={(event) =>
                      setAdditionalEmergencyContacts((current) =>
                        current.map((item, itemIndex) => (itemIndex === index ? { ...item, phone: event.target.value } : item)),
                      )
                    }
                    className={fieldClass}
                    placeholder="Phone number"
                    type="tel"
                  />
                  <input
                    value={contact.relationship ?? ''}
                    onChange={(event) =>
                      setAdditionalEmergencyContacts((current) =>
                        current.map((item, itemIndex) => (itemIndex === index ? { ...item, relationship: event.target.value } : item)),
                      )
                    }
                    className={fieldClass}
                    placeholder="Relationship"
                  />
                  <button
                    type="button"
                    onClick={() => setAdditionalEmergencyContacts((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                    className="rounded-lg border border-[#E4B4AD] px-4 py-2.5 text-sm font-semibold text-[#B45345] transition hover:bg-[#FDF4F2]"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Medical & insurance" description="Add the providers and coverage details you want easy access to." />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="pcd">
              Primary care doctor
            </label>
            <input
              id="pcd"
              value={primaryCareDoctor}
              onChange={(event) => setPrimaryCareDoctor(event.target.value)}
              className={fieldClass}
              placeholder="e.g. Dr. Sarah Chen"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="pcdPhone">
              Doctor phone
            </label>
            <input
              id="pcdPhone"
              type="tel"
              value={primaryCareDoctorPhone}
              onChange={(event) => setPrimaryCareDoctorPhone(event.target.value)}
              className={fieldClass}
              placeholder="e.g. (555) 987-6543"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="insProvider">
              Insurance provider
            </label>
            <input
              id="insProvider"
              value={insuranceProvider}
              onChange={(event) => setInsuranceProvider(event.target.value)}
              className={fieldClass}
              placeholder="e.g. Blue Cross Blue Shield"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#20362C]" htmlFor="insPolicy">
              Policy number
            </label>
            <input
              id="insPolicy"
              value={insurancePolicyNumber}
              onChange={(event) => setInsurancePolicyNumber(event.target.value)}
              className={fieldClass}
              placeholder="e.g. XYZ123456789"
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Pinned notes" description="A short high-priority note for the profile summary and future QR card." />
        <textarea
          rows={3}
          value={pinnedNotes}
          onChange={(event) => setPinnedNotes(event.target.value)}
          className={fieldClass}
          placeholder="e.g. DNR on file, prefers no opioids..."
        />
      </section>

      <div className="flex flex-col gap-3 border-t border-[#DCE8E0] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#789087]">
          Profile data is stored behind authenticated access and only visible to authorized account holders.
        </p>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? 'Saving…' : 'Save care profile'}
        </button>
      </div>
    </form>
  );
}
