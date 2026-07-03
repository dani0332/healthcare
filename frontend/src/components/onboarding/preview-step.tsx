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

  return (
    <OnboardingCard
      step={3}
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
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
          >
            {isSaving ? 'Saving...' : 'Build the care profile'}
          </button>
          <button
            type="button"
            onClick={() => router.push(onboardingRoutes.mode)}
            className="block w-full text-center text-sm font-medium text-[#45785A] transition hover:text-[#1A2E22]"
          >
            Back
          </button>
        </div>
      }
    >
      <section className="rounded-2xl border border-[#E8E0D8] bg-[#fcfaf7] p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#7BAE8A] text-sm font-semibold text-white">
            {name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-[#1A2E22]">{name}</p>
            <p className="text-xs text-[#5C6D5F]">Care dashboard preview</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-[#EBF4EE] px-3 py-1 text-xs text-[#4A7A5C]">Medication tracking</span>
          <span className="rounded-full bg-[#FDF0E8] px-3 py-1 text-xs text-[#8b4a24]">Appointments</span>
          <span className="rounded-full bg-[#EEF2FB] px-3 py-1 text-xs text-[#40608f]">Emergency info</span>
        </div>

        <div className="my-4 border-t border-[#E8E0D8]" />

        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-white px-3 py-2">
            <p className="text-sm text-[#1A2E22]">Create a care profile</p>
            <span className="rounded-full bg-[#EBF4EE] px-2.5 py-0.5 text-xs text-[#4A7A5C]">Next up</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-white px-3 py-2">
            <p className="text-sm text-[#1A2E22]">Add health basics</p>
            <span className="rounded-full bg-[#F8F3EC] px-2.5 py-0.5 text-xs text-[#8A6E4C]">Optional details</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-white px-3 py-2">
            <p className="text-sm text-[#1A2E22]">Capture current medications</p>
            <span className="rounded-full bg-[#EEF2FB] px-2.5 py-0.5 text-xs text-[#40608f]">Quick setup</span>
          </div>
        </div>
      </section>
    </OnboardingCard>
  );
}
