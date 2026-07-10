'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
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
      step={7}
      title="Invite your care circle"
      description="Bring one trusted person into the care plan now. They can create a Welluna account from the invitation link if needed."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleInvite}
            disabled={pending}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#3B6B4E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Sending invite...' : 'Send invite'}
          </button>
          <button
            type="button"
            onClick={() => finishFlow('skipped')}
            className="block w-full text-center text-sm text-[#5C6D5F] transition hover:text-[#1A2E22]"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={() => router.push(`${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}`)}
            className="block w-full text-center text-sm font-medium text-[#315C42] transition hover:text-[#1A2E22]"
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
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-circle-first-name">
              First name
            </label>
            <input
              id="onboarding-circle-first-name"
              type="text"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className="w-full rounded-xl border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2"
              placeholder="e.g. Sam"
              autoComplete="given-name"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-circle-last-name">
              Last name
            </label>
            <input
              id="onboarding-circle-last-name"
              type="text"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className="w-full rounded-xl border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2"
              placeholder="e.g. Johnson"
              autoComplete="family-name"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-circle-email">
            Invitee email
          </label>
          <input
            id="onboarding-circle-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-xl border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2"
            placeholder="caregiver@example.com"
          />
          <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
            If they do not have a Welluna account yet, they can create one from the invitation link.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="onboarding-circle-role">
            Access role
          </label>
          <select
            id="onboarding-circle-role"
            value={role}
            onChange={(event) => setRole(event.target.value as CircleMemberRole)}
            className="w-full rounded-xl border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2"
          >
            {roleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
            {roleOptions.find((option) => option.value === role)?.description}
          </p>
        </div>

        <p className="rounded-xl border border-[#dbe7dd] bg-[#f4f8f5] px-4 py-3 text-xs leading-5 text-[#28503a]">
          Invite links expire after 48 hours. Access can be changed or removed from the care circle page at any time.
        </p>
      </div>
    </OnboardingCard>
  );
}
