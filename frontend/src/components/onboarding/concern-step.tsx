'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { appendCompletedOnboardingStep, getOnboardingStepCount, onboardingPrimaryConcernOptions, onboardingRoutes } from '@/lib/onboarding';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { OnboardingPrimaryConcern } from '@/types/user';

export function ConcernStep() {
  const router = useRouter();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('concern', onboardingRoutes.mode);
  const [selected, setSelected] = useState<OnboardingPrimaryConcern | null>(state?.preferences?.primaryConcern ?? null);

  useEffect(() => {
    setSelected(state?.preferences?.primaryConcern ?? null);
  }, [state?.preferences?.primaryConcern]);

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  async function handleContinue() {
    const nextRoute = onboardingRoutes.profile;
    const nextStep = 'profile';

    saveStateInBackground(
      {
        primaryConcern: selected ?? undefined,
        currentStep: nextStep,
        lastRoute: nextRoute,
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'concern'),
      },
      'We could not save your onboarding preference right now.',
    );
    router.push(nextRoute);
  }

  return (
    <OnboardingCard
      step={2}
      totalSteps={getOnboardingStepCount(state.preferences?.mode)}
      referenceStepper
      title="What feels easiest to lose track of?"
      description="We will use this to shape the first part of your setup and send you to the right next step."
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
            onClick={() => router.push(onboardingRoutes.profile)}
            className="block w-full text-center text-base text-[#1A2E22] transition hover:text-[#108135]"
          >
            Skip for now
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
      <div className="space-y-4">
        {onboardingPrimaryConcernOptions.map((option) => {
          const isSelected = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setSelected(option.value)}
              className={`w-full rounded-[10px] border px-6 py-5 text-left transition-all ${
                isSelected
                  ? 'border-[#108135] bg-[#e4f2e7] shadow-sm'
                  : 'border-[#dfe5e1] bg-white hover:border-[#108135]/50 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-base font-semibold text-[#1A2E22]">{option.label}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#718a7e]">{option.description}</p>
                </div>
                {isSelected ? (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#3B6B4E] text-xs text-white">
                    ✓
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </OnboardingCard>
  );
}
