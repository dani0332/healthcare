'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { useCreateProfileMutation, useGetProfileQuery, useUpdateProfileMutation } from '@/store/api/profilesApi';
import { CatalogTagEditor } from './catalog-tag-editor';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { CareProfileRelationship } from '@/types/profiles';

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
  const [error, setError] = useState<string | null>(null);
  const hydratedProfileIdRef = useRef<string | null>(null);
  const hydratedAccountNameRef = useRef(false);
  const savedProfileIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const selfModeParam = searchParams.get('mode') === 'self';

  const profileId = useMemo(() => {
    const requestedId = searchParams.get('profileId');
    if (requestedId) return requestedId;
    if (state?.guideProgress?.activeProfileId) return state.guideProgress.activeProfileId;
    return state?.guideProgress?.completedSteps?.includes('profile') ? state.latestProfile?.id ?? null : null;
  }, [searchParams, state?.guideProgress?.activeProfileId, state?.guideProgress?.completedSteps, state?.latestProfile?.id]);
  const profileQuery = useGetProfileQuery(profileId ?? '', { skip: !profileId });

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile || hydratedProfileIdRef.current === profile.id) return;
    hydratedProfileIdRef.current = profile.id;
    const name = splitProfileName(profile.fullName);
    setFirstName(name.firstName);
    setLastName(name.lastName);
    setRelationship(profile.relationship);
    setMedicalConditions(profile.medicalConditions);
    setAllergies(profile.allergies);
  }, [profileQuery.data]);

  useEffect(() => {
    const isSelfMode = selfModeParam || state?.preferences?.mode === 'self';
    if (!isSelfMode || profileQuery.data || hydratedAccountNameRef.current) {
      return;
    }

    const accountName = splitProfileName(state.user.fullName);
    setFirstName(accountName.firstName);
    setLastName(accountName.lastName);
    setRelationship('self');
    hydratedAccountNameRef.current = true;
  }, [profileQuery.data, selfModeParam, state?.preferences?.mode, state?.user.fullName]);

  if (isLoading || !state || (profileId && profileQuery.isLoading)) {
    return <OnboardingLoadingCard />;
  }

  const isSelf = selfModeParam || state.preferences?.mode === 'self';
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

    if (profileId && profileQuery.isError) {
      setError('We could not load this care profile. Please refresh and try again.');
      return;
    }

    submittingRef.current = true;
    try {
      const existingProfileId = profileId ?? savedProfileIdRef.current;
      const profileData = {
        fullName,
        isSelf,
        relationship: isSelf ? 'self' : relationship,
        medicalConditions,
        allergies,
      } as const;
      const profile = existingProfileId
        ? await updateProfile({ profileId: existingProfileId, data: profileData }).unwrap()
        : await createProfile(profileData).unwrap();
      savedProfileIdRef.current = profile.id;
      const healthInfoRoute = `${onboardingRoutes.healthInfo}?profileId=${encodeURIComponent(profile.id)}`;

      saveStateInBackground(
        {
          mode: isSelf ? 'self' : 'caregiver',
          activeProfileId: profile.id,
          currentStep: 'health-info',
          lastRoute: healthInfoRoute,
          completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'profile'),
        },
        'We could not save your onboarding progress right now.',
      );

      router.push(`${healthInfoRoute}&profile=${existingProfileId ? 'updated' : 'created'}`);
    } catch {
      setError('We could not save the care profile right now.');
      toast.error('We could not save the care profile right now.');
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <OnboardingCard
      step={isSelf ? 4 : 3}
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
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Saving profile...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => router.push(isSelf ? onboardingRoutes.preview : onboardingRoutes.mode)}
            className="block w-full text-center text-sm font-medium text-[#45785A] transition hover:text-[#1A2E22]"
          >
            Back
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p>
        ) : null}

        {isSelf ? (
          <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3 text-sm text-[#5C6D5F]">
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
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-first-name">
                Their first name
              </label>
              <input
                id="onboarding-first-name"
                type="text"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                placeholder="Their first name"
                autoComplete="off"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-last-name">
                Their last name
              </label>
              <input
                id="onboarding-last-name"
                type="text"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                placeholder="Their last name"
                autoComplete="off"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-relationship">
                Your relationship
              </label>
              <select
                id="onboarding-relationship"
                value={relationship}
                onChange={(event) => setRelationship(event.target.value as CareProfileRelationship)}
                className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
              >
                {relationships.filter((item) => item !== 'self').map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </select>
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

        <p className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3 text-sm text-[#5C6D5F]">
          You can upload a photo and add fuller medical details from the profile screen after setup.
        </p>
      </div>
    </OnboardingCard>
  );
}
