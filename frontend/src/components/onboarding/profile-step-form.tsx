'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, getOnboardingStepCount, onboardingRoutes } from '@/lib/onboarding';
import { useCreateProfileMutation, useGetProfilesQuery, useUpdateProfileMutation } from '@/store/api/profilesApi';
import { CatalogTagEditor } from './catalog-tag-editor';
import { validateDateOfBirth } from '@/lib/date-of-birth';
import { HealthBasicsFields } from './health-basics-fields';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { BloodType, CareProfileRelationship } from '@/types/profiles';

const relationships: CareProfileRelationship[] = ['parent', 'spouse', 'sibling', 'child', 'friend', 'other', 'self'];

function splitProfileName(fullName: string | null | undefined) {
  const normalized = (fullName ?? '').trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { firstName: '', lastName: '' };
  }

  const [firstName = '', ...lastNameParts] = normalized.split(' ');
  return {
    firstName,
    lastName: lastNameParts.join(' '),
  };
}

export function ProfileStepForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('profile', onboardingRoutes.profile);
  const [createProfile, createProfileMeta] = useCreateProfileMutation();
  const [updateProfile, updateProfileMeta] = useUpdateProfileMutation();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [relationship, setRelationship] = useState<CareProfileRelationship>('other');
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [bloodType, setBloodType] = useState<BloodType>('unknown');
  const [error, setError] = useState<string | null>(null);
  const [dobError, setDobError] = useState<string | null>(null);
  const hydratedProfileIdRef = useRef<string | null>(null);
  const hydratedAccountNameRef = useRef(false);
  const savedProfileIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const selfModeParam = searchParams.get('mode') === 'self';
  const isSelf = selfModeParam || state?.preferences?.mode === 'self';

  const profilesQuery = useGetProfilesQuery(undefined, { skip: !state });
  const requestedProfileId = searchParams.get('profileId');
  const candidateProfileId = requestedProfileId ?? state?.guideProgress?.activeProfileId ?? null;
  const profileId = useMemo(() => {
    const modeProfile = profilesQuery.data?.find((profile) => profile.isSelf === isSelf);
    if (!candidateProfileId) return modeProfile?.id ?? null;

    const candidateProfile = profilesQuery.data?.find((profile) => profile.id === candidateProfileId);
    return candidateProfile?.isSelf === isSelf ? candidateProfile.id : modeProfile?.id ?? null;
  }, [candidateProfileId, isSelf, profilesQuery.data]);
  const profile = useMemo(
    () => profilesQuery.data?.find((item) => item.id === profileId) ?? null,
    [profileId, profilesQuery.data],
  );

  useEffect(() => {
    if (!profile || hydratedProfileIdRef.current === profile.id) return;
    hydratedProfileIdRef.current = profile.id;
    const name = splitProfileName(profile.fullName);
    setFirstName(name.firstName);
    setLastName(name.lastName);
    setRelationship(profile.relationship);
    setMedicalConditions(profile.medicalConditions);
    setAllergies(profile.allergies);
    setDateOfBirth(profile.dateOfBirth ?? '');
    setBloodType(profile.bloodType);
  }, [profile]);

  useEffect(() => {
    if (!isSelf || !state?.user || profile || hydratedAccountNameRef.current) {
      return;
    }

    const accountName = splitProfileName(state.user.fullName);
    setFirstName(accountName.firstName);
    setLastName(accountName.lastName);
    setRelationship('self');
    hydratedAccountNameRef.current = true;
  }, [isSelf, profile, state?.user?.fullName]);

  if (isLoading || !state || profilesQuery.isLoading) {
    return <OnboardingLoadingCard />;
  }

  const pending = isSaving || createProfileMeta.isLoading || updateProfileMeta.isLoading;

  async function handleContinue() {
    if (submittingRef.current) return;
    setError(null);

    const accountName = splitProfileName(state.user.fullName);
    const normalizedFirstName = (isSelf ? accountName.firstName || firstName : firstName).trim().replace(/\s+/g, ' ');
    const normalizedLastName = (isSelf ? accountName.lastName || lastName : lastName).trim().replace(/\s+/g, ' ');
    const fullName = [normalizedFirstName, normalizedLastName].filter(Boolean).join(' ');

    if (!normalizedFirstName || !normalizedLastName) {
      setError(isSelf ? 'Your account name is incomplete. Please update it before continuing.' : 'Please enter both first and last name for the care profile.');
      return;
    }

    if (profileId && profilesQuery.isError) {
      setError('We could not load this care profile. Please refresh and try again.');
      return;
    }

    // Says which field is wrong. The server's rejection arrived here as "We could not save
    // the care profile right now", which does not.
    const nextDobError = validateDateOfBirth(dateOfBirth);
    if (nextDobError) {
      setDobError(nextDobError);
      toast.error(nextDobError);
      const field = document.getElementById('onboarding-dob');
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field?.focus({ preventScroll: true });
      return;
    }
    setDobError(null);

    submittingRef.current = true;
    try {
      const existingProfileId = profileId ?? savedProfileIdRef.current;
      const profileData = {
        fullName,
        isSelf,
        relationship: isSelf ? 'self' : relationship,
        medicalConditions,
        allergies,
        dateOfBirth: dateOfBirth || undefined,
        bloodType,
      } as const;
      const profile = existingProfileId
        ? await updateProfile({ profileId: existingProfileId, data: profileData }).unwrap()
        : await createProfile(profileData).unwrap();
      savedProfileIdRef.current = profile.id;
      const medicationRoute = `${onboardingRoutes.medication}?profileId=${encodeURIComponent(profile.id)}`;

      saveStateInBackground(
        {
          mode: isSelf ? 'self' : 'caregiver',
          activeProfileId: profile.id,
          currentStep: 'medication',
          lastRoute: medicationRoute,
          completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'profile'),
        },
        'We could not save your onboarding progress right now.',
      );

      router.push(`${medicationRoute}&profile=${existingProfileId ? 'updated' : 'created'}`);
    } catch {
      setError('We could not save the care profile right now.');
      toast.error('We could not save the care profile right now.');
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <OnboardingCard
      step={3}
      totalSteps={getOnboardingStepCount(isSelf ? 'self' : 'caregiver')}
      referenceStepper
      title={isSelf ? 'Create your health profile' : "What is the name of the person you're caring for?"}
      description={isSelf
        ? 'Start with the basics so Welluna can anchor medications, reminders, and doctor information to the right person.'
        : 'Enter their name so their care information is saved under the correct profile and shown on your dashboard.'}
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={pending}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#087a2f] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Saving profile...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => router.push(onboardingRoutes.mode)}
            className="block w-full text-center text-base font-medium text-[#1A2E22] transition hover:text-[#108135]"
          >
            Back
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-[12px] border border-[#efb7ae] bg-[#fff4f2] px-4 py-3 text-sm text-[#8d3d34]">{error}</p>
        ) : null}

        {isSelf ? (
          <div className="rounded-[10px] border border-[#d8e4dc] bg-[#edf6f0] px-6 py-5 text-base text-[#1A2E22]">
            <p className="font-medium text-[#1A2E22]">Using your account name</p>
            <p className="mt-1">
              We will create your health profile for{' '}
              <span className="font-semibold text-[#1A2E22]">
                {[firstName, lastName].filter(Boolean).join(' ') || state.user.fullName || 'your account'}
              </span>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-first-name">
                Their first name
              </label>
              <input
                id="onboarding-first-name"
                type="text"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
                placeholder="Their first name"
                autoComplete="off"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-last-name">
                Their last name
              </label>
              <input
                id="onboarding-last-name"
                type="text"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
                placeholder="Their last name"
                autoComplete="off"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-relationship">
                Your relationship
              </label>
              <div className="relative">
                <select
                  id="onboarding-relationship"
                  value={relationship}
                  onChange={(event) => setRelationship(event.target.value as CareProfileRelationship)}
                  className="w-full appearance-none rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 pr-12 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
                >
                {relationships.filter((item) => item !== 'self').map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
                </select>
                <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1A2E22]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </div>
          </div>
        )}

        <CatalogTagEditor
          catalogType="medical-condition"
          label="Medical conditions"
          placeholder="e.g. Type 2 diabetes"
          tags={medicalConditions}
          onChange={setMedicalConditions}
        />

        <CatalogTagEditor
          catalogType="allergy"
          label="Allergies"
          placeholder="e.g. Penicillin"
          tags={allergies}
          onChange={setAllergies}
        />

        <HealthBasicsFields
          dateOfBirthError={dobError}
          dateOfBirth={dateOfBirth}
          bloodType={bloodType}
          onDateOfBirthChange={(value) => {
            setDateOfBirth(value);
            if (dobError) setDobError(null);
          }}
          onBloodTypeChange={setBloodType}
        />

        <p className="rounded-[10px] border border-[#d8e4dc] bg-[#f2f8f3] px-6 py-5 text-sm text-[#1A2E22]">
          You can upload a photo and add fuller medical details from the profile screen after setup.
        </p>
      </div>
    </OnboardingCard>
  );
}
