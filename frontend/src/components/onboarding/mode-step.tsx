'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { UserMode } from '@/types/user';

export function ModeStep() {
  const router = useRouter();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('mode', onboardingRoutes.mode);
  const [mode, setMode] = useState<UserMode | null>(state?.preferences?.mode ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state?.preferences?.mode) setMode(state.preferences.mode);
  }, [state?.preferences?.mode]);

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  async function handleContinue() {
    if (!mode) {
      setError('Please choose who you are setting up Welluna for.');
      return;
    }

    setError(null);
    const nextRoute = mode === 'caregiver' ? onboardingRoutes.profile : onboardingRoutes.preview;
    const nextStep = mode === 'caregiver' ? 'profile' : 'preview';
    const modeChanged = state.preferences?.mode !== mode;

    saveStateInBackground(
      {
        mode,
        currentStep: nextStep,
        lastRoute: nextRoute,
        ...(modeChanged ? { activeProfileId: null } : {}),
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'mode'),
      },
      'We could not save your setup mode right now.',
    );
    router.push(nextRoute);
  }

  function cardClass(selected: boolean) {
    return [
      'rounded-[10px] border p-5 text-left transition-all duration-200',
      selected ? 'border-[#108135] bg-[#e4f2e7]' : 'border-[#dfe5e1] bg-white hover:border-[#108135]/50',
    ].join(' ');
  }

  return (
    <OnboardingCard
      step={2}
      referenceStepper
      title="Who are you setting up Welluna for?"
      description="We will tailor the next steps based on whether you are tracking your own care or coordinating for someone else."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={isSaving}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#087a2f] disabled:cursor-wait disabled:opacity-75"
          >
            {isSaving ? 'Saving...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => router.push(onboardingRoutes.concern)}
            className="block w-full text-center text-sm font-medium text-[#315C42] transition hover:text-[#1A2E22]"
          >
            Back
          </button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <button type="button" className={cardClass(mode === 'self')} onClick={() => setMode('self')}>
          <div className="text-2xl" aria-hidden>
            🧘
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">My health</p>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
            Track your own medications, appointments, and health information.
          </p>
        </button>

        <button type="button" className={cardClass(mode === 'caregiver')} onClick={() => setMode('caregiver')}>
          <div className="text-2xl" aria-hidden>
            🤝
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">Someone I care for</p>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
            Coordinate care for a parent, spouse, or loved one with a shared source of truth.
          </p>
        </button>

        <div className="rounded-[10px] border border-[#dfe5e1] bg-white p-5 text-left">
          <div className="text-2xl" aria-hidden>
            🫶
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">Caregiver</p>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
            Track your own medications, appointments, and health information.
          </p>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
          {error}
        </p>
      ) : null}
    </OnboardingCard>
  );
}
