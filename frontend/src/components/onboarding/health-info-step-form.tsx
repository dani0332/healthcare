'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { useGetProfileQuery, useUpdateProfileMutation } from '@/store/api/profilesApi';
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
  const hydratedProfileIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const profileId = useMemo(
    () => searchParams.get('profileId') ?? state?.guideProgress?.activeProfileId ?? state?.latestProfile?.id ?? null,
    [searchParams, state?.guideProgress?.activeProfileId, state?.latestProfile?.id],
  );
  const profileQuery = useGetProfileQuery(profileId ?? '', { skip: !profileId });

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile || hydratedProfileIdRef.current === profile.id) return;
    hydratedProfileIdRef.current = profile.id;
    setDateOfBirth(profile.dateOfBirth ?? '');
    setBloodType(profile.bloodType);
  }, [profileQuery.data]);

  if (isLoading || !state || (profileId && profileQuery.isLoading)) {
    return <OnboardingLoadingCard />;
  }

  if (!profileId) {
    router.replace(onboardingRoutes.profile);
    return <OnboardingLoadingCard title="Returning to profile setup..." />;
  }

  const pending = isSaving || updateProfileMeta.isLoading;
  const today = new Date().toISOString().slice(0, 10);

  async function handleContinue() {
    if (submittingRef.current) return;
    setError(null);
    if (profileQuery.isError) {
      setError('We could not load this care profile. Please refresh and try again.');
      return;
    }
    submittingRef.current = true;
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
          activeProfileId: profileId,
          lastRoute: `${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}`,
          completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'health-info'),
        },
        'We could not save your onboarding progress right now.',
      );

      router.push(`${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}&profile=created`);
    } catch {
      setError('We could not save the health details right now.');
      toast.error('We could not save the health details right now.');
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <OnboardingCard
      step={5}
      referenceStepper
      title={profileQuery.data?.fullName ? `Add health basics for ${profileQuery.data.fullName}` : 'Add the health basics'}
      description="These details help make medication history, emergency context, and doctor conversations more complete."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={pending}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#087a2f] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Saving details...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => router.push(`${onboardingRoutes.profile}?profileId=${encodeURIComponent(profileId)}`)}
            className="block w-full text-center text-base font-medium text-[#1A2E22] transition hover:text-[#108135]"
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
          <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-dob">
            Date of Birth
          </label>
          <input
            id="onboarding-dob"
            type="date"
            max={today}
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-blood-type">
            Blood Type
          </label>
          <div className="relative">
            <select
              id="onboarding-blood-type"
              value={bloodType}
              onChange={(event) => setBloodType(event.target.value as BloodType)}
              className="w-full appearance-none rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 pr-12 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
            >
              {bloodTypes.map((option) => (
                <option key={option} value={option}>
                  {option === 'unknown' ? 'Unknown' : option}
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1A2E22]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </div>

        <p className="rounded-[10px] border border-[#d8e4dc] bg-[#edf6f0] px-6 py-5 text-sm text-[#1A2E22]">
          You can continue even if you do not have these details right now. They can be updated later from the profile page.
        </p>
      </div>
    </OnboardingCard>
  );
}
