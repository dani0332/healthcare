'use client';

import { useRouter } from 'next/navigation';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

export function PreviewStep() {
  const router = useRouter();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('preview', onboardingRoutes.preview);

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  const isSelf = state.preferences?.mode === 'self';
  const name = isSelf ? 'You' : state.user.fullName?.split(/\s+/)[0] ?? 'Your loved one';

  async function handleContinue() {
    const profileRoute = isSelf ? `${onboardingRoutes.profile}?mode=self` : onboardingRoutes.profile;
    saveStateInBackground(
      {
        currentStep: 'profile',
        lastRoute: profileRoute,
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'preview'),
      },
      'We could not move your onboarding forward right now.',
    );
    router.push(profileRoute);
  }

  function UserIcon() {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7 fill-none stroke-current stroke-[1.7]">
        <circle cx="12" cy="7" r="3.2" />
        <path d="M5.5 20c.5-3.6 2.7-5.7 6.5-5.7s6 2.1 6.5 5.7" />
      </svg>
    );
  }

  return (
    <OnboardingCard
      step={3}
      referenceStepper
      title={isSelf ? 'Everything stays in one secure place.' : `Build a calm, shared care plan for ${name}.`}
      description={
        isSelf
          ? 'Welluna will help you keep medications, appointments, and emergency details easy to find.'
          : 'Welluna gives your family one secure place to coordinate medications, appointments, and emergency details.'
      }
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={isSaving}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#087a2f] disabled:cursor-wait disabled:opacity-75"
          >
            {isSaving ? 'Saving...' : 'Build the care profile'}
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
      <section className="rounded-[10px] border border-[#dfe5e1] bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-[50px] w-[50px] items-center justify-center rounded-[10px] bg-[#108135] text-white">
            <UserIcon />
          </div>
          <div>
            <p className="font-semibold text-[#1A2E22]">{name}</p>
            <p className="text-xs text-[#5C6D5F]">Care dashboard preview</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-[8px] bg-[#edf6f0] px-3 py-2 text-sm text-[#008c38]">Medication Tracking</span>
          <span className="rounded-[8px] bg-[#fbf0f2] px-3 py-2 text-sm text-[#d90000]">Appointments</span>
          <span className="rounded-[8px] bg-[#edf2fc] px-3 py-2 text-sm text-[#2464d3]">Emergency Info</span>
        </div>

        <div className="space-y-3 mt-8">
          <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4">
            <p className="text-sm text-[#1A2E22]">Create a care profile</p>
            <span className="rounded-[5px] bg-[#edf7f0] px-3 py-2 text-xs text-[#008c38]">Next up</span>
          </div>
          <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4">
            <p className="text-sm text-[#1A2E22]">Add health basics</p>
            <span className="rounded-[5px] bg-[#fbf0f1] px-3 py-2 text-xs text-[#d90000]">Optional details</span>
          </div>
          <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4">
            <p className="text-sm text-[#1A2E22]">Capture current medications</p>
            <span className="rounded-[5px] bg-[#edf2fc] px-3 py-2 text-xs text-[#2464d3]">Quick setup</span>
          </div>
        </div>
      </section>
    </OnboardingCard>
  );
}
