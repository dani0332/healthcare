'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { useUpdateProfileMutation } from '@/store/api/profilesApi';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { BloodType } from '@/types/profiles';

const bloodTypes: BloodType[] = ['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function HealthInfoStepForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('health-info', onboardingRoutes.healthInfo);
  const [updateProfile, updateProfileMeta] = useUpdateProfileMutation();
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [bloodType, setBloodType] = useState<BloodType>('unknown');
  const [error, setError] = useState<string | null>(null);

  const profileId = useMemo(
    () => searchParams.get('profileId') ?? state?.latestProfile?.id ?? null,
    [searchParams, state?.latestProfile?.id],
  );

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  if (!profileId) {
    router.replace(onboardingRoutes.profile);
    return <OnboardingLoadingCard title="Returning to profile setup..." />;
  }

  const pending = isSaving || updateProfileMeta.isLoading;
  const today = new Date().toISOString().slice(0, 10);

  async function handleContinue() {
    setError(null);
    try {
      await updateProfile({
        profileId,
        data: {
          dateOfBirth: dateOfBirth || undefined,
          bloodType,
        },
      }).unwrap();

      saveStateInBackground(
        {
          currentStep: 'medication',
          lastRoute: `${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}`,
          completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'health-info'),
        },
        'We could not save your onboarding progress right now.',
      );

      router.push(`${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}&profile=created`);
    } catch {
      setError('We could not save the health details right now.');
      toast.error('We could not save the health details right now.');
    }
  }

  return (
    <OnboardingCard
      step={5}
      title="Add the health basics"
      description="These details help make medication history, emergency context, and doctor conversations more complete."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={pending}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Saving details...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => router.push(onboardingRoutes.profile)}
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

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-dob">
            Date of birth
          </label>
          <input
            id="onboarding-dob"
            type="date"
            max={today}
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-blood-type">
            Blood type
          </label>
          <select
            id="onboarding-blood-type"
            value={bloodType}
            onChange={(event) => setBloodType(event.target.value as BloodType)}
            className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          >
            {bloodTypes.map((option) => (
              <option key={option} value={option}>
                {option === 'unknown' ? 'Unknown' : option}
              </option>
            ))}
          </select>
        </div>

        <p className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3 text-sm text-[#5C6D5F]">
          You can continue even if you do not have these details right now. They can be updated later from the profile page.
        </p>
      </div>
    </OnboardingCard>
  );
}
