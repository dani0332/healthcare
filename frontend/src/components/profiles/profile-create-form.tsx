'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCreateProfileMutation } from '@/store/api/profilesApi';
import { profileRoutes } from '@/lib/routes';
import {
  bloodTypeOptions,
  careSituationOptions,
  profileGenderOptions,
  profileRelationshipOptions,
} from '@/lib/profiles';
import { ProfileTagInput } from './profile-tag-input';
import type { BloodType, CareProfileGender, CareProfileRelationship, CareSituation } from '@/types/profiles';

const fieldClass =
  'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';

type SectionTitleProps = {
  title: string;
  description?: string;
};

function SectionTitle({ title, description }: SectionTitleProps) {
  return (
    <div>
      <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">{title}</h3>
      {description ? <p className="mt-1 text-xs text-[#5c6d5f]">{description}</p> : null}
    </div>
  );
}

export function ProfileCreateForm() {
  const router = useRouter();
  const [createProfile, { isLoading }] = useCreateProfileMutation();
  const [fullName, setFullName] = useState('');
  const [isSelf, setIsSelf] = useState(false);
  const [relationship, setRelationship] = useState<CareProfileRelationship>('other');
  const [gender, setGender] = useState<CareProfileGender>('prefer_not_to_say');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [bloodType, setBloodType] = useState<BloodType>('unknown');
  const [zipCode, setZipCode] = useState('');
  const [careSituation, setCareSituation] = useState<CareSituation>('family');
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState('');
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
        primaryCareDoctor: primaryCareDoctor.trim() || undefined,
        primaryCareDoctorPhone: primaryCareDoctorPhone.trim() || undefined,
        insuranceProvider: insuranceProvider.trim() || undefined,
        insurancePolicyNumber: insurancePolicyNumber.trim() || undefined,
        pinnedNotes: pinnedNotes.trim() || undefined,
      }).unwrap();

      toast.success('Care profile created.');
      router.push(profileRoutes.edit(profile.id));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create profile.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <SectionTitle
          title="Basic details"
          description="Create a profile for the person you are caring for. You can refine everything later."
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="fullName">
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 block text-sm font-medium text-[#2d4a38]">Is this profile for you?</p>
            <button
              type="button"
              onClick={() => {
                setIsSelf((current) => !current);
                setRelationship((current) => (current === 'self' ? 'other' : 'self'));
              }}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                isSelf
                  ? 'bg-[#7BAE8A] text-white'
                  : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'
              }`}
            >
              {isSelf ? 'Yes, this is me' : 'No, this is someone I care for'}
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="dob">
              Date of birth
            </label>
            <input
              id="dob"
              type="date"
              value={dateOfBirth}
              onChange={(event) => setDateOfBirth(event.target.value)}
              className={fieldClass}
            />
          </div>
        </div>

        {!isSelf ? (
          <div>
            <p className="mb-2 block text-sm font-medium text-[#2d4a38]">Relationship</p>
            <select
              value={relationship}
              onChange={(event) => setRelationship(event.target.value as CareProfileRelationship)}
              className={fieldClass}
            >
              {profileRelationshipOptions
                .filter((option) => option.value !== 'self')
                .map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
            </select>
          </div>
        ) : null}

        <div>
          <p className="mb-2 block text-sm font-medium text-[#2d4a38]">Biological sex</p>
          <div className="flex flex-wrap gap-2">
            {profileGenderOptions.map((option) => {
              const selected = gender === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setGender(option.value)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    selected
                      ? 'bg-[#7BAE8A] text-white'
                      : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bloodType">
              Blood type
            </label>
            <select
              id="bloodType"
              value={bloodType}
              onChange={(event) => setBloodType(event.target.value as BloodType)}
              className={fieldClass}
            >
              {bloodTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="zipCode">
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
            {zipError ? <p className="mt-1 text-xs text-[#9b4336]">{zipError}</p> : null}
          </div>
        </div>

        <div>
          <p className="mb-2 block text-sm font-medium text-[#2d4a38]">Care situation</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {careSituationOptions.map((option) => {
              const selected = careSituation === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setCareSituation(option.value)}
                  className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                    selected
                      ? 'border-[#7BAE8A] bg-[#EBF4EE] text-[#1A2E22]'
                      : 'border-[#E8E0D8] bg-white text-[#5C6D5F]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Health information" description="Track the context that matters most for care coordination." />

        <ProfileTagInput
          label="Medical conditions"
          description="Add one condition at a time."
          values={medicalConditions}
          onChange={setMedicalConditions}
          placeholder="e.g. Type 2 diabetes"
          accentClassName="bg-[#7BAE8A]"
        />

        <ProfileTagInput
          label="Allergies"
          description="Add each allergy as a separate tag."
          values={allergies}
          onChange={setAllergies}
          placeholder="e.g. Penicillin"
          accentClassName="bg-[#F2A97E]"
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="notes">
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

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Emergency contact" description="Who should be contacted first if needed?" />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecName">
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
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecPhone">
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
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecRel">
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
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Medical & insurance" description="Add the providers and coverage details you want easy access to." />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="pcd">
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
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="pcdPhone">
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
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="insProvider">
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
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="insPolicy">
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

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Pinned notes" description="A short high-priority note for the profile summary and future QR card." />
        <textarea
          rows={3}
          value={pinnedNotes}
          onChange={(event) => setPinnedNotes(event.target.value)}
          className={fieldClass}
          placeholder="e.g. DNR on file, prefers no opioids..."
        />
      </section>

      <div className="flex flex-col gap-3 border-t border-[#E8E0D8] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#5c6d5f]">
          Profile data is stored behind authenticated access and only visible to authorized account holders.
        </p>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? 'Saving…' : 'Save care profile'}
        </button>
      </div>
    </form>
  );
}
