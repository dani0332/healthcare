'use client';

import { useMemo, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useDeleteProfileMutation, useUpdateProfileMutation } from '@/store/api/profilesApi';
import { getApiErrorMessage } from '@/lib/api-client';
import { profileRoutes } from '@/lib/routes';
import {
  bloodTypeOptions,
  careSituationOptions,
  profileGenderOptions,
  profileRelationshipOptions,
} from '@/lib/profiles';
import type { BloodType, CareProfile, CareProfileEmergencyContact, CareProfileGender, CareProfileRelationship, CareSituation } from '@/types/profiles';
import { ProfileTagInput } from './profile-tag-input';
import { ProfilePhotoUploader } from './profile-photo-uploader';

const fieldClass =
  'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';

type Props = {
  profile: CareProfile;
};

type FormState = {
  fullName: string;
  isSelf: boolean;
  relationship: CareProfileRelationship;
  gender: CareProfileGender;
  dateOfBirth: string;
  bloodType: BloodType;
  zipCode: string;
  careSituation: CareSituation;
  medicalConditions: string[];
  allergies: string[];
  notes: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  preferredHospitalName: string;
  preferredHospitalLocation: string;
  preferredLanguage: string;
  additionalEmergencyContacts: CareProfileEmergencyContact[];
  primaryCareDoctor: string;
  primaryCareDoctorPhone: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  pinnedNotes: string;
};

function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">{title}</h3>
      {description ? <p className="mt-1 text-xs text-[#5c6d5f]">{description}</p> : null}
    </div>
  );
}

function normalizeDateForInput(value: string | null | undefined) {
  if (!value) return '';
  return value.includes('T') ? value.slice(0, 10) : value;
}

function normalizeStringArray(values: string[] | null | undefined) {
  return (values ?? []).map((value) => value.trim()).filter(Boolean);
}

function normalizeEmergencyContacts(values: CareProfileEmergencyContact[] | null | undefined) {
  return (values ?? []).map((contact) => ({
    name: contact.name ?? '',
    phone: contact.phone ?? '',
    relationship: contact.relationship ?? '',
  }));
}

function cleanEmergencyContacts(values: CareProfileEmergencyContact[]) {
  return values
    .map((contact) => ({
      name: contact.name.trim(),
      phone: contact.phone.trim(),
      relationship: contact.relationship?.trim() || undefined,
    }))
    .filter((contact) => contact.name && contact.phone);
}

function buildInitialState(profile: CareProfile): FormState {
  return {
    fullName: profile.fullName ?? '',
    isSelf: Boolean(profile.isSelf),
    relationship: profile.relationship ?? 'other',
    gender: profile.gender ?? 'prefer_not_to_say',
    dateOfBirth: normalizeDateForInput(profile.dateOfBirth),
    bloodType: profile.bloodType ?? 'unknown',
    zipCode: profile.zipCode ?? '',
    careSituation: profile.careSituation ?? 'family',
    medicalConditions: normalizeStringArray(profile.medicalConditions),
    allergies: normalizeStringArray(profile.allergies),
    notes: profile.notes ?? '',
    emergencyContactName: profile.emergencyContactName ?? '',
    emergencyContactPhone: profile.emergencyContactPhone ?? '',
    emergencyContactRelationship: profile.emergencyContactRelationship ?? '',
    preferredHospitalName: profile.preferredHospitalName ?? '',
    preferredHospitalLocation: profile.preferredHospitalLocation ?? '',
    preferredLanguage: profile.preferredLanguage ?? '',
    additionalEmergencyContacts: normalizeEmergencyContacts(profile.additionalEmergencyContacts),
    primaryCareDoctor: profile.primaryCareDoctor ?? '',
    primaryCareDoctorPhone: profile.primaryCareDoctorPhone ?? '',
    insuranceProvider: profile.insuranceProvider ?? '',
    insurancePolicyNumber: profile.insurancePolicyNumber ?? '',
    pinnedNotes: profile.pinnedNotes ?? '',
  };
}

export function ProfileEditForm({ profile }: Props) {
  const router = useRouter();
  const [updateProfile, updateState] = useUpdateProfileMutation();
  const [deleteProfile, deleteState] = useDeleteProfileMutation();
  const [state, setState] = useState<FormState>(() => buildInitialState(profile));
  const [zipError, setZipError] = useState<string | null>(null);
  const lastSyncedProfileKeyRef = useRef(`${profile.id}:${profile.updatedAt}`);
  const lastSyncedSnapshotRef = useRef(JSON.stringify(buildInitialState(profile)));

  const initialSnapshot = useMemo(() => JSON.stringify(buildInitialState(profile)), [profile]);
  const currentSnapshot = useMemo(() => JSON.stringify(state), [state]);
  const hasUnsavedChanges = initialSnapshot !== currentSnapshot;
  const busy = updateState.isLoading || deleteState.isLoading;

  useEffect(() => {
    const nextKey = `${profile.id}:${profile.updatedAt}`;
    const profileChanged = nextKey !== lastSyncedProfileKeyRef.current;
    const localStateStillSynced = currentSnapshot === lastSyncedSnapshotRef.current;

    if (!profileChanged) {
      return;
    }

    if (localStateStillSynced || !hasUnsavedChanges) {
      const nextState = buildInitialState(profile);
      const nextSnapshot = JSON.stringify(nextState);
      lastSyncedProfileKeyRef.current = nextKey;
      lastSyncedSnapshotRef.current = nextSnapshot;
      setState(nextState);
    }
  }, [currentSnapshot, hasUnsavedChanges, profile]);

  useEffect(() => {
    if (!hasUnsavedChanges || updateState.isLoading) return;

    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    const clickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      const sameOrigin = href.startsWith('/') || href.startsWith(window.location.origin);
      if (!sameOrigin) return;
      const confirmed = window.confirm('You have unsaved changes. Leave this page anyway?');
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('click', clickCapture, true);

    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('click', clickCapture, true);
    };
  }, [hasUnsavedChanges, updateState.isLoading]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setZipError(null);

    const trimmedName = state.fullName.trim();
    if (!trimmedName) {
      toast.error('Please enter a full name.');
      return;
    }

    const trimmedZip = state.zipCode.trim();
    if (trimmedZip && !/^\d{5}$/.test(trimmedZip)) {
      setZipError('Please enter a valid 5-digit ZIP code.');
      return;
    }

    try {
      const updated = await updateProfile({
        profileId: profile.id,
        data: {
          fullName: trimmedName,
          isSelf: state.isSelf,
          relationship: state.isSelf ? 'self' : state.relationship,
          gender: state.gender,
          dateOfBirth: state.dateOfBirth || undefined,
          bloodType: state.bloodType,
          zipCode: trimmedZip || undefined,
          careSituation: state.careSituation,
          medicalConditions: state.medicalConditions,
          allergies: state.allergies,
          notes: state.notes.trim() || undefined,
          emergencyContactName: state.emergencyContactName.trim() || undefined,
          emergencyContactPhone: state.emergencyContactPhone.trim() || undefined,
          emergencyContactRelationship: state.emergencyContactRelationship.trim() || undefined,
          preferredHospitalName: state.preferredHospitalName.trim() || undefined,
          preferredHospitalLocation: state.preferredHospitalLocation.trim() || undefined,
          preferredLanguage: state.preferredLanguage.trim() || undefined,
          additionalEmergencyContacts: cleanEmergencyContacts(state.additionalEmergencyContacts),
          primaryCareDoctor: state.primaryCareDoctor.trim() || undefined,
          primaryCareDoctorPhone: state.primaryCareDoctorPhone.trim() || undefined,
          insuranceProvider: state.insuranceProvider.trim() || undefined,
          insurancePolicyNumber: state.insurancePolicyNumber.trim() || undefined,
          pinnedNotes: state.pinnedNotes.trim() || undefined,
        },
      }).unwrap();

      const nextState = buildInitialState(updated);
      const nextSnapshot = JSON.stringify(nextState);
      lastSyncedProfileKeyRef.current = `${updated.id}:${updated.updatedAt}`;
      lastSyncedSnapshotRef.current = nextSnapshot;
      setState(nextState);
      toast.success('Care profile updated.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update profile.'));
    }
  }

  async function handleDeleteProfile() {
    if (!window.confirm('Delete this care profile? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteProfile(profile.id).unwrap();
      toast.success('Care profile deleted.');
      router.push(profileRoutes.list);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete profile.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <SectionTitle title="Profile photo" description="Add or replace the photo shown with this profile." />
        <ProfilePhotoUploader profileId={profile.id} fullName={state.fullName || profile.fullName} currentPhotoUrl={profile.photoUrl} />
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Basic details" />

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="fullName">
            Full name
          </label>
          <input
            id="fullName"
            value={state.fullName}
            onChange={(event) => setField('fullName', event.target.value)}
            className={fieldClass}
            autoComplete="name"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 block text-sm font-medium text-[#2d4a38]">Is this profile for you?</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setState((current) => ({
                    ...current,
                    isSelf: true,
                    relationship: 'self',
                  }))
                }
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  state.isSelf ? 'bg-[#7BAE8A] text-white' : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() =>
                  setState((current) => ({
                    ...current,
                    isSelf: false,
                    relationship: 'other',
                  }))
                }
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  !state.isSelf ? 'bg-[#7BAE8A] text-white' : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'
                }`}
              >
                No, this is someone I care for
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="dob">
              Date of birth
            </label>
            <input
              id="dob"
              type="date"
              value={state.dateOfBirth}
              onChange={(event) => setField('dateOfBirth', event.target.value)}
              className={fieldClass}
            />
          </div>
        </div>

        {!state.isSelf ? (
          <div>
            <p className="mb-2 block text-sm font-medium text-[#2d4a38]">Relationship</p>
            <select
              value={state.relationship}
              onChange={(event) => setField('relationship', event.target.value as CareProfileRelationship)}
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
              const selected = state.gender === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setField('gender', option.value)}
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
              value={state.bloodType}
              onChange={(event) => setField('bloodType', event.target.value as BloodType)}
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
              value={state.zipCode}
              onChange={(event) => {
                setField('zipCode', event.target.value);
                if (zipError) setZipError(null);
              }}
              className={fieldClass}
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
              const selected = state.careSituation === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setField('careSituation', option.value)}
                  className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                    selected
                      ? 'border-[#7BAE8A] bg-[#7BAE8A] font-semibold text-white'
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
        <SectionTitle title="Health information" />
        <ProfileTagInput
          label="Medical conditions"
          description="Add one condition at a time."
          values={state.medicalConditions}
          onChange={(values) => setField('medicalConditions', values)}
          placeholder="e.g. Type 2 diabetes"
          accentClassName="bg-[#7BAE8A]"
        />
        <ProfileTagInput
          label="Allergies"
          description="Add each allergy as a separate tag."
          values={state.allergies}
          onChange={(values) => setField('allergies', values)}
          placeholder="e.g. Penicillin"
          accentClassName="bg-[#7BAE8A]"
        />
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="notes">
            Notes
          </label>
          <textarea
            id="notes"
            rows={4}
            value={state.notes}
            onChange={(event) => setField('notes', event.target.value)}
            className={fieldClass}
          />
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle
          title="Emergency QR details"
          description="These details are shown on the emergency QR card when the related visibility toggles are enabled."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecName">
              Contact name
            </label>
            <input
              id="ecName"
              value={state.emergencyContactName}
              onChange={(event) => setField('emergencyContactName', event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecPhone">
              Contact phone
            </label>
            <input
              id="ecPhone"
              type="tel"
              value={state.emergencyContactPhone}
              onChange={(event) => setField('emergencyContactPhone', event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecRel">
              Relationship
            </label>
            <input
              id="ecRel"
              value={state.emergencyContactRelationship}
              onChange={(event) => setField('emergencyContactRelationship', event.target.value)}
              className={fieldClass}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="preferredHospitalName">
              Preferred hospital name
            </label>
            <input
              id="preferredHospitalName"
              value={state.preferredHospitalName}
              onChange={(event) => setField('preferredHospitalName', event.target.value)}
              className={fieldClass}
              placeholder="e.g. Northside Medical Center"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="preferredHospitalLocation">
              Preferred hospital location
            </label>
            <input
              id="preferredHospitalLocation"
              value={state.preferredHospitalLocation}
              onChange={(event) => setField('preferredHospitalLocation', event.target.value)}
              className={fieldClass}
              placeholder="e.g. 123 Main St, Austin, TX"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="preferredLanguage">
              Preferred language
            </label>
            <input
              id="preferredLanguage"
              value={state.preferredLanguage}
              onChange={(event) => setField('preferredLanguage', event.target.value)}
              className={fieldClass}
              placeholder="e.g. English"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#2d4a38]">Additional emergency contacts</p>
              <p className="mt-1 text-xs text-[#5c6d5f]">Add a second emergency number or more if first responders need alternates.</p>
            </div>
            <button
              type="button"
              onClick={() => setField('additionalEmergencyContacts', [...state.additionalEmergencyContacts, { name: '', phone: '', relationship: '' }])}
              className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Add contact
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {state.additionalEmergencyContacts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#D8CFC4] bg-white px-4 py-3 text-sm text-[#5c6d5f]">
                No additional contacts yet.
              </p>
            ) : (
              state.additionalEmergencyContacts.map((contact, index) => (
                <div key={index} className="grid gap-3 rounded-xl border border-[#E8E0D8] bg-white p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <input
                    value={contact.name}
                    onChange={(event) =>
                      setField(
                        'additionalEmergencyContacts',
                        state.additionalEmergencyContacts.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, name: event.target.value } : item,
                        ),
                      )
                    }
                    className={fieldClass}
                    placeholder="Contact name"
                  />
                  <input
                    value={contact.phone}
                    onChange={(event) =>
                      setField(
                        'additionalEmergencyContacts',
                        state.additionalEmergencyContacts.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, phone: event.target.value } : item,
                        ),
                      )
                    }
                    className={fieldClass}
                    placeholder="Phone number"
                    type="tel"
                  />
                  <input
                    value={contact.relationship ?? ''}
                    onChange={(event) =>
                      setField(
                        'additionalEmergencyContacts',
                        state.additionalEmergencyContacts.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, relationship: event.target.value } : item,
                        ),
                      )
                    }
                    className={fieldClass}
                    placeholder="Relationship"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setField(
                        'additionalEmergencyContacts',
                        state.additionalEmergencyContacts.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                    className="rounded-full border border-[#E8E0D8] px-4 py-2 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FDF0E8]"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Medical & insurance" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="pcd">
              Primary care doctor
            </label>
            <input
              id="pcd"
              value={state.primaryCareDoctor}
              onChange={(event) => setField('primaryCareDoctor', event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="pcdPhone">
              Doctor phone
            </label>
            <input
              id="pcdPhone"
              type="tel"
              value={state.primaryCareDoctorPhone}
              onChange={(event) => setField('primaryCareDoctorPhone', event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="insProvider">
              Insurance provider
            </label>
            <input
              id="insProvider"
              value={state.insuranceProvider}
              onChange={(event) => setField('insuranceProvider', event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="insPolicy">
              Policy number
            </label>
            <input
              id="insPolicy"
              value={state.insurancePolicyNumber}
              onChange={(event) => setField('insurancePolicyNumber', event.target.value)}
              className={fieldClass}
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Pinned notes" />
        <textarea
          rows={3}
          value={state.pinnedNotes}
          onChange={(event) => setField('pinnedNotes', event.target.value)}
          className={fieldClass}
        />
      </section>

      <div className="flex flex-col gap-3 border-t border-[#E8E0D8] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#5c6d5f]">
            Profile data is stored behind authenticated access and only visible to authorized account holders.
          </p>
          {hasUnsavedChanges && !busy ? (
            <p className="mt-1 text-xs font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => router.push(profileRoutes.detail(profile.id))}
            className="rounded-full border border-[#e6ddd3] bg-white px-5 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
          >
            Back to profile
          </button>
          <button
            type="button"
            onClick={handleDeleteProfile}
            disabled={busy}
            className="rounded-full border border-[#c45c4a]/30 bg-white px-5 py-2.5 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2] disabled:opacity-60"
          >
            {deleteState.isLoading ? 'Deleting…' : 'Delete profile'}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {updateState.isLoading ? 'Saving…' : 'Update care profile'}
          </button>
        </div>
      </div>
    </form>
  );
}
