'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { appendCompletedOnboardingStep, onboardingPrimaryConcernOptions, onboardingRoutes } from '@/lib/onboarding';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { OnboardingPrimaryConcern } from '@/types/user';

export function ConcernStep() {
  const router = useRouter();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('concern', onboardingRoutes.concern);
  const [selected, setSelected] = useState<OnboardingPrimaryConcern | null>(state?.preferences?.primaryConcern ?? null);

  useEffect(() => {
    setSelected(state?.preferences?.primaryConcern ?? null);
  }, [state?.preferences?.primaryConcern]);

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  async function handleContinue() {
    saveStateInBackground(
      {
        primaryConcern: selected ?? undefined,
        currentStep: 'mode',
        lastRoute: onboardingRoutes.mode,
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'concern'),
      },
      'We could not save your onboarding preference right now.',
    );
    router.push(onboardingRoutes.mode);
  }

  return (
    <OnboardingCard
      step={1}
      title="What feels easiest to lose track of?"
      description="We will use this to shape the first part of your setup and send you to the right next step."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={isSaving}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
          >
            {isSaving ? 'Saving...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={() => router.push(onboardingRoutes.mode)}
            className="block w-full text-center text-sm text-[#5C6D5F] transition hover:text-[#1A2E22]"
          >
            Skip for now
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {onboardingPrimaryConcernOptions.map((option) => {
          const isSelected = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setSelected(option.value)}
              className={`w-full rounded-2xl border px-4 py-4 text-left transition-all ${
                isSelected
                  ? 'border-[#7BAE8A] bg-[#EBF4EE] shadow-sm'
                  : 'border-[#E8E0D8] bg-white hover:border-[#7BAE8A]/50 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1A2E22]">{option.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C6D5F]">{option.description}</p>
                </div>
                {isSelected ? (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A] text-xs text-white">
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
