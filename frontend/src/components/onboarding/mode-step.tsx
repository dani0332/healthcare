'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { appendCompletedOnboardingStep, getOnboardingStepCount, onboardingRoutes } from '@/lib/onboarding';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';
import type { UserMode } from '@/types/user';

type ModeCard = 'self' | 'someone';

/**
 * Onboarding option icons.
 *
 * These were emoji — a lotus and a handshake — which render as a different picture on every
 * platform, carry a colour palette nothing else in Welluna uses, and read as decoration
 * rather than as part of the product. Drawn in the same stroked line style as the rest of
 * the app's icons, and inheriting the card's colour so they shift with its selected state.
 */
function SelfCareIcon() {
  return (
    <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="7" r="3.2" />
      <path d="M5 20c.9-3.8 3.6-5.8 7-5.8s6.1 2 7 5.8" strokeLinecap="round" />
    </svg>
  );
}

function SharedCareIcon() {
  return (
    <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="8.5" cy="7.5" r="2.8" />
      <circle cx="16.5" cy="9" r="2.3" />
      <path d="M3 19.5c.8-3.3 3-5 5.5-5s4.7 1.7 5.5 5" strokeLinecap="round" />
      <path d="M16 14.6c2 .4 3.4 1.9 4 4.9" strokeLinecap="round" />
    </svg>
  );
}

export function ModeStep() {
  const router = useRouter();
  const { state, isLoading, isSaving, saveState } = useOnboardingStep('mode', onboardingRoutes.concern);
  const [mode, setMode] = useState<UserMode | null>(state?.preferences?.mode ?? null);
  const [selectedCard, setSelectedCard] = useState<ModeCard>(state?.preferences?.mode === 'caregiver' ? 'someone' : 'self');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state?.preferences?.mode) {
      setMode(state.preferences.mode);
      setSelectedCard(state.preferences.mode === 'caregiver' ? 'someone' : 'self');
    }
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
    const modeChanged = state.preferences?.mode !== mode;
    const completedSteps = modeChanged
      ? (state.guideProgress?.completedSteps ?? []).filter((completedStep) => completedStep === 'mode' || completedStep === 'concern')
      : appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'mode');

    try {
      await saveState({
        mode,
        currentStep: 'concern',
        lastRoute: onboardingRoutes.mode,
        ...(modeChanged ? { activeProfileId: null } : {}),
        completedSteps,
      });
      router.push(onboardingRoutes.mode);
    } catch {
      setError('We could not save your setup mode right now. Please try again.');
    }
  }

  function cardClass(selected: boolean) {
    return [
      'rounded-[10px] border p-5 text-left transition-all duration-200',
      selected ? 'border-[#108135] bg-[#e4f2e7]' : 'border-[#dfe5e1] bg-white hover:border-[#108135]/50',
    ].join(' ');
  }

  return (
    <OnboardingCard
      step={1}
      totalSteps={getOnboardingStepCount(mode)}
      referenceStepper
      title="Who are you setting up Welluna for?"
      description="We will tailor the next steps based on whether you are tracking your own care or coordinating for someone else."
      footer={
        <div>
          <button
            type="button"
            onClick={handleContinue}
            disabled={isSaving}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#087a2f] disabled:cursor-wait disabled:opacity-75"
          >
            {isSaving ? 'Saving...' : 'Continue'}
          </button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:mx-auto lg:max-w-[760px]">
        <button type="button" className={cardClass(selectedCard === 'self')} onClick={() => { setMode('self'); setSelectedCard('self'); }}>
          <div className="text-[#108135]">
            <SelfCareIcon />
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">My health</p>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
            Track your own medications, appointments, and health information.
          </p>
        </button>

        <button type="button" className={cardClass(selectedCard === 'someone')} onClick={() => { setMode('caregiver'); setSelectedCard('someone'); }}>
          <div className="text-[#108135]">
            <SharedCareIcon />
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">Someone I care for</p>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
            Coordinate care for a parent, spouse, or loved one with a shared source of truth.
          </p>
        </button>

      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
          {error}
        </p>
      ) : null}
    </OnboardingCard>
  );
}
