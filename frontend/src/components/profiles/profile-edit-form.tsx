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
  'h-12 w-full rounded-lg border border-[#DCE8E0] bg-white px-3 py-2.5 text-sm text-[#20362C] outline-none placeholder:text-[#8A9A8D] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15';
const fieldErrorClass =
  'border-[#C45C4A] bg-[#FFF8F6] focus:border-[#C45C4A] focus:ring-2 focus:ring-[#C45C4A]/20';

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

type FieldErrors = Partial<Record<keyof FormState, string>>;

const profileFieldOrder: (keyof FormState)[] = [
  'fullName',
  'dateOfBirth',
  'relationship',
  'gender',
  'bloodType',
  'zipCode',
  'careSituation',
  'medicalConditions',
  'allergies',
  'notes',
  'emergencyContactName',
  'emergencyContactPhone',
  'emergencyContactRelationship',
  'preferredHospitalName',
  'preferredHospitalLocation',
  'preferredLanguage',
  'additionalEmergencyContacts',
  'primaryCareDoctor',
  'primaryCareDoctorPhone',
  'insuranceProvider',
  'insurancePolicyNumber',
  'pinnedNotes',
];

const apiFieldToFormField: Record<string, keyof FormState> = {
  fullName: 'fullName',
  dateOfBirth: 'dateOfBirth',
  relationship: 'relationship',
  gender: 'gender',
  bloodType: 'bloodType',
  zipCode: 'zipCode',
  careSituation: 'careSituation',
  medicalConditions: 'medicalConditions',
  allergies: 'allergies',
  notes: 'notes',
  emergencyContactName: 'emergencyContactName',
  emergencyContactPhone: 'emergencyContactPhone',
  emergencyContactRelationship: 'emergencyContactRelationship',
  preferredHospitalName: 'preferredHospitalName',
  preferredHospitalLocation: 'preferredHospitalLocation',
  preferredLanguage: 'preferredLanguage',
  additionalEmergencyContacts: 'additionalEmergencyContacts',
  primaryCareDoctor: 'primaryCareDoctor',
  primaryCareDoctorPhone: 'primaryCareDoctorPhone',
  insuranceProvider: 'insuranceProvider',
  insurancePolicyNumber: 'insurancePolicyNumber',
  pinnedNotes: 'pinnedNotes',
};

function readErrorMessages(error: unknown) {
  const payload = typeof error === 'object' && error
    ? (error as { data?: unknown; response?: { data?: unknown }; message?: unknown }).data ?? (error as { response?: { data?: unknown } }).response?.data
    : undefined;

  const message = payload && typeof payload === 'object'
    ? (payload as { message?: unknown }).message
    : typeof error === 'object' && error
      ? (error as { message?: unknown }).message
      : undefined;

  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }

  return typeof message === 'string' && message.trim() ? [message] : [];
}

function parseProfileFieldErrors(error: unknown): FieldErrors {
  const messages = readErrorMessages(error);
  const fieldErrors: FieldErrors = {};

  for (const message of messages) {
    const matchedApiField = Object.keys(apiFieldToFormField).find((field) =>
      message === field ||
      message.startsWith(`${field} `) ||
      message.startsWith(`${field}.`) ||
      message.includes(`property ${field} `),
    );

    if (!matchedApiField) {
      continue;
    }

    const formField = apiFieldToFormField[matchedApiField];
    fieldErrors[formField] ??= message;
  }

  return fieldErrors;
}

function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h3 className="text-lg font-semibold leading-6 text-[#20362C]">{title}</h3>
      {description ? <p className="mt-1 text-xs leading-5 text-[#789086]">{description}</p> : null}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs font-medium text-[#9B4336]">{message}</p> : null;
}

type ProfileSelectOption = { value: string; label: string };

function ProfileSelect({
  id,
  value,
  options,
  className,
  fieldName,
  invalid,
  describedBy,
  onChange,
}: {
  id: string;
  value: string;
  options: ProfileSelectOption[];
  className: string;
  fieldName: keyof FormState;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} data-profile-field={fieldName} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`${className} flex items-center justify-between text-left`}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <span>{selectedOption?.label}</span>
        <svg className={`h-4 w-4 shrink-0 text-[#20362C] transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {isOpen ? (
        <div role="listbox" aria-labelledby={id} className="absolute inset-x-0 top-full z-30 mt-2 max-h-60 overflow-y-auto rounded-lg border border-[#DCE8E0] bg-white p-1.5 shadow-[0_12px_28px_rgba(32,54,44,0.14)]">
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`flex min-h-10 w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${selected ? 'bg-[#EAF5ED] font-semibold text-[#108135]' : 'text-[#20362C] hover:bg-[#F5FAF6]'}`}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
              >
                <span>{option.label}</span>
                {selected ? <span className="text-[#108135]">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Enter a date of birth as YYYY-MM-DD.';

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'That is not a real date.';
  if (parsed.toISOString().slice(0, 10) !== value) return 'That is not a real date.';

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (parsed.getTime() > todayUtc) return 'Date of birth cannot be in the future.';
  if (parsed.getUTCFullYear() < 1900) return 'Enter a date of birth from 1900 onwards.';

  return null;
}

export function ProfileEditForm({ profile }: Props) {
  const router = useRouter();
  const [updateProfile, updateState] = useUpdateProfileMutation();
  const [deleteProfile, deleteState] = useDeleteProfileMutation();
  const [state, setState] = useState<FormState>(() => buildInitialState(profile));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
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

  function getFieldClass(field: keyof FormState) {
    return `${fieldClass} ${fieldErrors[field] ? fieldErrorClass : ''}`;
  }

  function scrollToField(field: keyof FormState) {
    window.requestAnimationFrame(() => {
      const element = document.querySelector<HTMLElement>(`[data-profile-field="${field}"]`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
        element.focus({ preventScroll: true });
      } else {
        element?.querySelector<HTMLElement>('input, textarea, select, button')?.focus({ preventScroll: true });
      }
    });
  }

  function showFieldErrors(nextErrors: FieldErrors, message = 'Please fix the highlighted field before saving.') {
    setFieldErrors(nextErrors);
    setFormError(message);
    const firstField = profileFieldOrder.find((field) => nextErrors[field]);
    if (firstField) {
      scrollToField(firstField);
    }
  }

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    if (fieldErrors[key]) {
      setFieldErrors((current) => {
        const { [key]: _removed, ...rest } = current;
        return rest;
      });
      setFormError(null);
    }
    setState((current) => ({ ...current, [key]: value }));
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    // Checked here as well as on the server, so the field highlights and scrolls into view
    // without a round trip. `max` on a date input constrains the picker but does not stop a
    // date being typed, which is how 07/06/2027 reached the save button.
    const dobError = validateDateOfBirth(state.dateOfBirth);
    if (dobError) {
      showFieldErrors({ dateOfBirth: dobError });
      toast.error(dobError);
      return;
    }

    const trimmedName = state.fullName.trim();
    if (!trimmedName) {
      showFieldErrors({ fullName: 'Please enter a full name.' });
      toast.error('Please enter a full name.');
      return;
    }

    const trimmedZip = state.zipCode.trim();
    if (trimmedZip && !/^\d{5}$/.test(trimmedZip)) {
      showFieldErrors({ zipCode: 'Please enter a valid 5-digit ZIP code.' });
      toast.error('Please enter a valid 5-digit ZIP code.');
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
      const nextFieldErrors = parseProfileFieldErrors(error);
      const message = getApiErrorMessage(error, 'Could not update profile.');

      if (Object.keys(nextFieldErrors).length > 0) {
        showFieldErrors(nextFieldErrors, message);
      } else {
        setFormError(message);
      }

      toast.error(message);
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
    <form onSubmit={handleSubmit} className="space-y-5">
      {formError ? (
        <div className="rounded-lg border border-[#C45C4A]/30 bg-[#FDF4F2] px-4 py-3 text-sm text-[#7A3D32]" role="alert">
          <p className="font-semibold">Cannot save profile</p>
          <p className="mt-1">{formError}</p>
        </div>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Profile photo" description="Add or replace the photo shown with this profile." />
        <ProfilePhotoUploader profileId={profile.id} fullName={state.fullName || profile.fullName} currentPhotoUrl={profile.photoUrl} variant="theme" />
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Basic details" />

        <div>
          <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="fullName">
            Full name
          </label>
          <input
            id="fullName"
            data-profile-field="fullName"
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'fullName-error' : undefined}
            value={state.fullName}
            onChange={(event) => setField('fullName', event.target.value)}
            className={getFieldClass('fullName')}
            autoComplete="name"
          />
          <div id="fullName-error">
            <FieldError message={fieldErrors.fullName} />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-4">
          <div className="w-fit max-w-full">
            <p className="mb-2 block text-sm font-medium text-[#20362C]">Is this profile for you?</p>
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
                className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                  state.isSelf ? 'border-[#8DC29F] bg-[#EAF5ED] text-[#108135]' : 'border-[#DCE8E0] bg-white text-[#20362C]'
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
                className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                  !state.isSelf ? 'border-[#8DC29F] bg-[#EAF5ED] text-[#108135]' : 'border-[#DCE8E0] bg-white text-[#20362C]'
                }`}
              >
                No, this is someone I care for
              </button>
            </div>
          </div>

          <div className="h-px w-full shrink-0 bg-[#DCE8E0] sm:h-16 sm:w-px" aria-hidden="true" />

          <div className="w-fit max-w-full">
            <p className="mb-2 block text-sm font-medium text-[#20362C]">Biological sex</p>
            <div
              data-profile-field="gender"
              className={`flex flex-wrap gap-2 rounded-xl ${fieldErrors.gender ? 'border border-[#C45C4A] bg-[#FFF8F6] p-2' : ''}`}
            >
              {profileGenderOptions.map((option) => {
                const selected = state.gender === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setField('gender', option.value)}
                    className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                      selected
                        ? 'border-[#8DC29F] bg-[#EAF5ED] text-[#108135]'
                        : 'border-[#DCE8E0] bg-white text-[#20362C]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <FieldError message={fieldErrors.gender} />
          </div>
        </div>

        {!state.isSelf ? (
          <div>
            <p className="mb-2 block text-sm font-medium text-[#20362C]">Relationship</p>
            <ProfileSelect
              id="relationship"
              value={state.relationship}
              options={profileRelationshipOptions.filter((option) => option.value !== 'self')}
              fieldName="relationship"
              invalid={Boolean(fieldErrors.relationship)}
              describedBy={fieldErrors.relationship ? 'relationship-error' : undefined}
              onChange={(value) => setField('relationship', value as CareProfileRelationship)}
              className={`${getFieldClass('relationship')} pr-3`}
            />
            <div id="relationship-error">
              <FieldError message={fieldErrors.relationship} />
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="dob">
              Date of birth
            </label>
            <input
              id="dob"
              type="date"
              max={todayForDateInput()}
              min="1900-01-01"
              data-profile-field="dateOfBirth"
              aria-invalid={Boolean(fieldErrors.dateOfBirth)}
              aria-describedby={fieldErrors.dateOfBirth ? 'dateOfBirth-error' : undefined}
              value={state.dateOfBirth}
              onChange={(event) => setField('dateOfBirth', event.target.value)}
              className={getFieldClass('dateOfBirth')}
            />
            <div id="dateOfBirth-error">
              <FieldError message={fieldErrors.dateOfBirth} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="bloodType">
              Blood type
            </label>
            <ProfileSelect
              id="bloodType"
              value={state.bloodType}
              options={bloodTypeOptions}
              fieldName="bloodType"
              invalid={Boolean(fieldErrors.bloodType)}
              describedBy={fieldErrors.bloodType ? 'bloodType-error' : undefined}
              onChange={(value) => setField('bloodType', value as BloodType)}
              className={`${getFieldClass('bloodType')} pr-3`}
            />
            <div id="bloodType-error">
              <FieldError message={fieldErrors.bloodType} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="zipCode">
              ZIP code
            </label>
            <input
              id="zipCode"
              data-profile-field="zipCode"
              aria-invalid={Boolean(fieldErrors.zipCode)}
              aria-describedby={fieldErrors.zipCode ? 'zipCode-error' : undefined}
              value={state.zipCode}
              onChange={(event) => setField('zipCode', event.target.value)}
              className={getFieldClass('zipCode')}
              maxLength={5}
              inputMode="numeric"
            />
            <div id="zipCode-error">
              <FieldError message={fieldErrors.zipCode} />
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 block text-sm font-medium text-[#20362C]">Care situation</p>
          <div
            data-profile-field="careSituation"
            className={`grid gap-2 rounded-xl sm:grid-cols-4 ${fieldErrors.careSituation ? 'border border-[#C45C4A] bg-[#FFF8F6] p-2' : ''}`}
          >
            {careSituationOptions.map((option) => {
              const selected = state.careSituation === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setField('careSituation', option.value)}
                  className={`rounded-lg border px-4 py-3 text-left text-sm transition ${
                    selected
                      ? 'border-[#8DC29F] bg-[#EAF5ED] font-semibold text-[#108135]'
                      : 'border-[#DCE8E0] bg-white text-[#20362C]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <FieldError message={fieldErrors.careSituation} />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Health information" />
        <div data-profile-field="medicalConditions" className={fieldErrors.medicalConditions ? 'rounded-xl border border-[#C45C4A] bg-[#FFF8F6] p-3' : undefined}>
          <ProfileTagInput
            label="Medical conditions"
            description="Add one condition at a time."
            values={state.medicalConditions}
            onChange={(values) => setField('medicalConditions', values)}
            placeholder="e.g. Type 2 diabetes"
            accentClassName="bg-[#108135]"
            variant="theme"
          />
          <FieldError message={fieldErrors.medicalConditions} />
        </div>
        <div data-profile-field="allergies" className={fieldErrors.allergies ? 'rounded-xl border border-[#C45C4A] bg-[#FFF8F6] p-3' : undefined}>
          <ProfileTagInput
            label="Allergies"
            description="Add each allergy as a separate tag."
            values={state.allergies}
            onChange={(values) => setField('allergies', values)}
            placeholder="e.g. Penicillin"
            accentClassName="bg-[#108135]"
            variant="theme"
          />
          <FieldError message={fieldErrors.allergies} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="notes">
            Notes
          </label>
          <textarea
            id="notes"
            data-profile-field="notes"
            aria-invalid={Boolean(fieldErrors.notes)}
            aria-describedby={fieldErrors.notes ? 'notes-error' : undefined}
            rows={4}
            value={state.notes}
            onChange={(event) => setField('notes', event.target.value)}
            className={`${getFieldClass('notes')} h-auto min-h-28`}
          />
          <div id="notes-error">
            <FieldError message={fieldErrors.notes} />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle
          title="LunaTag™ details"
          description="These details are shown on LunaTag™ when the related visibility toggles are enabled."
        />
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="ecName">
              Contact name
            </label>
            <input
              id="ecName"
              data-profile-field="emergencyContactName"
              aria-invalid={Boolean(fieldErrors.emergencyContactName)}
              value={state.emergencyContactName}
              onChange={(event) => setField('emergencyContactName', event.target.value)}
              className={getFieldClass('emergencyContactName')}
            />
            <FieldError message={fieldErrors.emergencyContactName} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="ecPhone">
              Contact phone
            </label>
            <input
              id="ecPhone"
              type="tel"
              data-profile-field="emergencyContactPhone"
              aria-invalid={Boolean(fieldErrors.emergencyContactPhone)}
              value={state.emergencyContactPhone}
              onChange={(event) => setField('emergencyContactPhone', event.target.value)}
              className={getFieldClass('emergencyContactPhone')}
            />
            <FieldError message={fieldErrors.emergencyContactPhone} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="ecRel">
              Relationship
            </label>
            <input
              id="ecRel"
              data-profile-field="emergencyContactRelationship"
              aria-invalid={Boolean(fieldErrors.emergencyContactRelationship)}
              value={state.emergencyContactRelationship}
              onChange={(event) => setField('emergencyContactRelationship', event.target.value)}
              className={getFieldClass('emergencyContactRelationship')}
            />
            <FieldError message={fieldErrors.emergencyContactRelationship} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="preferredHospitalName">
              Preferred hospital name
            </label>
            <input
              id="preferredHospitalName"
              data-profile-field="preferredHospitalName"
              aria-invalid={Boolean(fieldErrors.preferredHospitalName)}
              value={state.preferredHospitalName}
              onChange={(event) => setField('preferredHospitalName', event.target.value)}
              className={getFieldClass('preferredHospitalName')}
              placeholder="e.g. Northside Medical Center"
            />
            <FieldError message={fieldErrors.preferredHospitalName} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="preferredHospitalLocation">
              Preferred hospital location
            </label>
            <input
              id="preferredHospitalLocation"
              data-profile-field="preferredHospitalLocation"
              aria-invalid={Boolean(fieldErrors.preferredHospitalLocation)}
              value={state.preferredHospitalLocation}
              onChange={(event) => setField('preferredHospitalLocation', event.target.value)}
              className={getFieldClass('preferredHospitalLocation')}
              placeholder="e.g. 123 Main St, Austin, TX"
            />
            <FieldError message={fieldErrors.preferredHospitalLocation} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="preferredLanguage">
              Preferred language
            </label>
            <input
              id="preferredLanguage"
              data-profile-field="preferredLanguage"
              aria-invalid={Boolean(fieldErrors.preferredLanguage)}
              value={state.preferredLanguage}
              onChange={(event) => setField('preferredLanguage', event.target.value)}
              className={getFieldClass('preferredLanguage')}
              placeholder="e.g. English"
            />
            <FieldError message={fieldErrors.preferredLanguage} />
          </div>
        </div>

        <div className="rounded-lg border border-[#DCE8E0] bg-[#F7FAF8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#20362C]">Additional emergency contacts</p>
              <p className="mt-1 text-xs text-[#789086]">Add a second emergency number or more if first responders need alternates.</p>
            </div>
            <button
              type="button"
              onClick={() => setField('additionalEmergencyContacts', [...state.additionalEmergencyContacts, { name: '', phone: '', relationship: '' }])}
              className="rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
            >
              Add contact
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {state.additionalEmergencyContacts.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#C7D8CC] bg-white px-4 py-3 text-sm text-[#71877D]">
                No additional contacts yet.
              </p>
            ) : (
              state.additionalEmergencyContacts.map((contact, index) => (
                <div
                  key={index}
                  data-profile-field={index === 0 ? 'additionalEmergencyContacts' : undefined}
                  className={`grid gap-3 rounded-xl border bg-white p-3 sm:grid-cols-[1fr_1fr_1fr_auto] ${
                    fieldErrors.additionalEmergencyContacts ? 'border-[#C45C4A]' : 'border-[#DCE8E0]'
                  }`}
                >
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
                    className={getFieldClass('additionalEmergencyContacts')}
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
                    className={getFieldClass('additionalEmergencyContacts')}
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
                    className={getFieldClass('additionalEmergencyContacts')}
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
                    className="rounded-lg border border-[#C45C4A]/40 px-4 py-2.5 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FDF0F2]"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
            <FieldError message={fieldErrors.additionalEmergencyContacts} />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Medical & insurance" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="pcd">
              Primary care doctor
            </label>
            <input
              id="pcd"
              data-profile-field="primaryCareDoctor"
              aria-invalid={Boolean(fieldErrors.primaryCareDoctor)}
              value={state.primaryCareDoctor}
              onChange={(event) => setField('primaryCareDoctor', event.target.value)}
              className={getFieldClass('primaryCareDoctor')}
            />
            <FieldError message={fieldErrors.primaryCareDoctor} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="pcdPhone">
              Doctor phone
            </label>
            <input
              id="pcdPhone"
              type="tel"
              data-profile-field="primaryCareDoctorPhone"
              aria-invalid={Boolean(fieldErrors.primaryCareDoctorPhone)}
              value={state.primaryCareDoctorPhone}
              onChange={(event) => setField('primaryCareDoctorPhone', event.target.value)}
              className={getFieldClass('primaryCareDoctorPhone')}
            />
            <FieldError message={fieldErrors.primaryCareDoctorPhone} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="insProvider">
              Insurance provider
            </label>
            <input
              id="insProvider"
              data-profile-field="insuranceProvider"
              aria-invalid={Boolean(fieldErrors.insuranceProvider)}
              value={state.insuranceProvider}
              onChange={(event) => setField('insuranceProvider', event.target.value)}
              className={getFieldClass('insuranceProvider')}
            />
            <FieldError message={fieldErrors.insuranceProvider} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#20362C]" htmlFor="insPolicy">
              Policy number
            </label>
            <input
              id="insPolicy"
              data-profile-field="insurancePolicyNumber"
              aria-invalid={Boolean(fieldErrors.insurancePolicyNumber)}
              value={state.insurancePolicyNumber}
              onChange={(event) => setField('insurancePolicyNumber', event.target.value)}
              className={getFieldClass('insurancePolicyNumber')}
            />
            <FieldError message={fieldErrors.insurancePolicyNumber} />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SectionTitle title="Pinned notes" />
        <textarea
          data-profile-field="pinnedNotes"
          aria-invalid={Boolean(fieldErrors.pinnedNotes)}
          rows={3}
          value={state.pinnedNotes}
          onChange={(event) => setField('pinnedNotes', event.target.value)}
          className={`${getFieldClass('pinnedNotes')} h-auto min-h-28`}
        />
        <FieldError message={fieldErrors.pinnedNotes} />
      </section>

      <div className="flex flex-col gap-3 border-t border-[#DCE8E0] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#71877D]">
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
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#20362C] bg-white px-5 py-2.5 text-sm font-semibold text-[#20362C] transition hover:bg-[#F3F8F4]"
          >
            Back to profile
          </button>
          <button
            type="button"
            onClick={handleDeleteProfile}
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#C45C4A]/40 bg-white px-5 py-2.5 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FDF4F2] disabled:opacity-60"
          >
            {deleteState.isLoading ? 'Deleting…' : 'Delete profile'}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {updateState.isLoading ? 'Saving…' : 'Update care profile'}
          </button>
        </div>
      </div>
    </form>
  );
}
