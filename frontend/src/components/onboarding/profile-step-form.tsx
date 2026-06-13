'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { useCreateProfileMutation } from '@/store/api/profilesApi';
import { TagEditor } from './tag-editor';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { CareProfileRelationship } from '@/types/profiles';

const relationships: CareProfileRelationship[] = ['parent', 'spouse', 'sibling', 'child', 'friend', 'other', 'self'];

export function ProfileStepForm() {
  const router = useRouter();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('profile', onboardingRoutes.profile);
  const [createProfile, createProfileMeta] = useCreateProfileMutation();
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState<CareProfileRelationship>('other');
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  const isSelf = state.preferences?.mode === 'self';
  const pending = isSaving || createProfileMeta.isLoading;

  async function handleContinue() {
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter a full name for the care profile.');
      return;
    }

    try {
      const profile = await createProfile({
        fullName: fullName.trim(),
        isSelf,
        relationship: isSelf ? 'self' : relationship,
        medicalConditions,
        allergies,
      }).unwrap();

      saveStateInBackground(
        {
          currentStep: 'health-info',
          lastRoute: `${onboardingRoutes.healthInfo}?profileId=${encodeURIComponent(profile.id)}`,
          completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'profile'),
        },
        'We could not save your onboarding progress right now.',
      );

      toast.success('Care profile created.');
      router.push(`${onboardingRoutes.healthInfo}?profileId=${encodeURIComponent(profile.id)}&profile=created`);
    } catch {
      setError('We could not create the care profile right now.');
      toast.error('We could not create the care profile right now.');
    }
  }

  return (
    <OnboardingCard
      step={4}
      title={isSelf ? 'Create your health profile' : 'Create the care profile'}
      description="Start with the basics so WellunaCare can anchor medications, reminders, and doctor information to the right person."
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
            onClick={() => router.push(onboardingRoutes.preview)}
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

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-full-name">
              {isSelf ? 'Your full name' : 'Their full name'}
            </label>
            <input
              id="onboarding-full-name"
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
              placeholder={isSelf ? 'Your name' : 'Their name'}
            />
          </div>

          {!isSelf ? (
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
          ) : null}
        </div>

        <TagEditor
          label="Medical conditions"
          placeholder="e.g. Type 2 diabetes"
          tags={medicalConditions}
          onChange={setMedicalConditions}
        />

        <TagEditor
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
