'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { appendCompletedOnboardingStep, getOnboardingStepCount, onboardingRoutes } from '@/lib/onboarding';
import { useInviteCircleMemberMutation } from '@/store/api/circleApi';
import type { CircleMemberRole } from '@/types/circle';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

const roleOptions: Array<{ value: CircleMemberRole; label: string; description: string }> = [
  {
    value: 'admin',
    label: 'Admin',
    description: 'Can manage the care profile, medications, appointments, and circle members.',
  },
  {
    value: 'editor',
    label: 'Editor',
    description: 'Can add and update care information without managing circle access.',
  },
  {
    value: 'caregiver',
    label: 'Caregiver',
    description: 'Can help coordinate day-to-day care tasks and updates.',
  },
  {
    value: 'viewer',
    label: 'Viewer',
    description: 'Can view shared care details without making changes.',
  },
];

export function CircleStepForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('circle', onboardingRoutes.circle);
  const [inviteMember, inviteMeta] = useInviteCircleMemberMutation();
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<CircleMemberRole>('caregiver');
  const [error, setError] = useState<string | null>(null);

  const profileId = useMemo(
    () => searchParams.get('profileId') ?? state?.latestProfile?.id ?? null,
    [searchParams, state?.latestProfile?.id],
  );
  const profileState = searchParams.get('profile') ?? (state?.profileCount ? 'created' : 'skipped');
  const medicationState = searchParams.get('medication') ?? (state?.medicationCount ? 'created' : 'skipped');

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  if (!profileId) {
    router.replace(onboardingRoutes.profile);
    return <OnboardingLoadingCard title="Returning to profile setup..." />;
  }

  if (state.preferences?.mode === 'self') {
    router.replace(`${onboardingRoutes.done}?profileId=${encodeURIComponent(profileId)}&profile=created&medication=skipped`);
    return <OnboardingLoadingCard title="Returning to your setup..." />;
  }

  const pending = isSaving || inviteMeta.isLoading;

  function finishFlow(circleState: 'invited' | 'skipped') {
    const destination = `${onboardingRoutes.done}?profileId=${encodeURIComponent(profileId)}&profile=${encodeURIComponent(
      profileState,
    )}&medication=${encodeURIComponent(medicationState)}&circle=${circleState}`;

    saveStateInBackground(
      {
        currentStep: 'done',
        lastRoute: destination,
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'circle'),
      },
      'We could not save your onboarding progress right now.',
    );

    router.push(destination);
  }

  async function handleInvite() {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFirstName = firstName.trim().replace(/\s+/g, ' ');
    const normalizedLastName = lastName.trim().replace(/\s+/g, ' ');
    const normalizedName = [normalizedFirstName, normalizedLastName].filter(Boolean).join(' ');

    if (!normalizedEmail || !normalizedFirstName || !normalizedLastName) {
      setError('Please enter the invitee first name, last name, and email address.');
      return;
    }

    setError(null);

    try {
      await inviteMember({
        profileId,
        email: normalizedEmail,
        fullName: normalizedName,
        role,
      }).unwrap();

      toast.success('Care circle invitation sent.');
      finishFlow('invited');
    } catch (inviteError) {
      const message = getApiErrorMessage(inviteError, 'We could not send the care circle invite right now.');
      setError(message);
      toast.error(message);
    }
  }

  return (
    <OnboardingCard
      step={5}
      totalSteps={getOnboardingStepCount(state.preferences?.mode)}
      referenceStepper
      title="Invite your care circle"
      description="Bring one trusted person into the care plan now. They can create a Welluna account from the invitation link if needed."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleInvite}
            disabled={pending}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#0c6d2c] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Sending invite...' : 'Send invite'}
          </button>
          <button
            type="button"
            onClick={() => finishFlow('skipped')}
            className="block w-full text-center text-base text-[#1A2E22] transition hover:text-[#108135]"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={() => router.push(`${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}`)}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-circle-first-name">
              First Name
            </label>
            <input
              id="onboarding-circle-first-name"
              type="text"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
              placeholder="e.g. Sam"
              autoComplete="given-name"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-circle-last-name">
              Last Name
            </label>
            <input
              id="onboarding-circle-last-name"
              type="text"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
              placeholder="e.g. Johnson"
              autoComplete="family-name"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-circle-email">
            Invitee Email
          </label>
          <input
            id="onboarding-circle-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
            placeholder="caregiver@example.com"
          />
          <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
            If they do not have a Welluna account yet, they can create one from the invitation link.
          </p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-circle-role">
            Access Role
          </label>
          <div className="relative">
            <select
              id="onboarding-circle-role"
              value={role}
              onChange={(event) => setRole(event.target.value as CircleMemberRole)}
              className="w-full appearance-none rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 pr-12 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
            >
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1A2E22]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
            {roleOptions.find((option) => option.value === role)?.description}
          </p>
        </div>

          <p className="rounded-[10px] border border-[#d8e4dc] bg-[#edf6f0] px-6 py-5 text-sm leading-5 text-[#1A2E22]">
          Invite links expire after 48 hours. Access can be changed or removed from the care circle page at any time.
        </p>
      </div>
    </OnboardingCard>
  );
}
