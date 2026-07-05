'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { formatConcernLabel, resolvePostOnboardingDestination } from '@/lib/onboarding';
import { useCompleteOnboardingMutation } from '@/store/api/onboardingApi';
import { useAppDispatch } from '@/store/hooks';
import { authSlice } from '@/store/slices/authSlice';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

const POST_ONBOARDING_DESTINATION_KEY = 'Welluna:post-onboarding-destination';

const termsReviewItems = [
  {
    title: 'Care information',
    body: 'Welluna helps organize care details, reminders, documents, medications, and family coordination. It does not replace professional medical advice, diagnosis, or treatment.',
  },
  {
    title: 'Emergency use',
    body: 'For urgent or life-threatening symptoms, call emergency services or seek immediate medical care. Do not rely on the app as the only source of emergency information.',
  },
  {
    title: 'Your account',
    body: 'Keep your login details secure and make sure the information you enter is accurate and appropriate for the people you support.',
  },
  {
    title: 'Privacy',
    body: 'Care information may be shared with people you invite to the care circle based on the access you grant. Review the Privacy Policy for details about how information is handled.',
  },
  {
    title: 'Updates',
    body: 'Welluna may update these terms over time. If the current version requires acceptance, you will be asked to agree before continuing.',
  },
];

function statusBadge(done: boolean) {
  return done ? (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4EE] text-[#2d5c3d]" aria-label="Completed">
      ✓
    </span>
  ) : (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FCEBEB] text-[#B6453A]" aria-label="Not completed">
      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function CompletionPanel() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const { state, isLoading } = useOnboardingStep('done', '/onboarding/done', { allowCompleted: true });
  const [completeOnboarding, completeMeta] = useCompleteOnboardingMutation();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const profileCreated = useMemo(() => searchParams.get('profile') === 'created', [searchParams]);
  const medicationCreated = useMemo(() => searchParams.get('medication') === 'created', [searchParams]);
  const circleInvited = useMemo(() => searchParams.get('circle') === 'invited', [searchParams]);
  const profileId = useMemo(() => searchParams.get('profileId') ?? state?.latestProfile?.id ?? null, [searchParams, state?.latestProfile?.id]);
  const destination = useMemo(
    () => resolvePostOnboardingDestination(state?.preferences?.primaryConcern, profileId),
    [profileId, state?.preferences?.primaryConcern],
  );

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  async function handleComplete() {
    if (!state.hasAcceptedCurrentTerms && !accepted) {
      setError('Please review and agree to the Terms of Service before continuing.');
      return;
    }

    setError(null);
    try {
      const response = await completeOnboarding({ termsVersion: state.currentTermsVersion, destination }).unwrap();
      dispatch(authSlice.actions.setSession(response.state.user));
      toast.success(response.message);
      const pendingDestination = window.sessionStorage.getItem(POST_ONBOARDING_DESTINATION_KEY);
      if (pendingDestination) {
        window.sessionStorage.removeItem(POST_ONBOARDING_DESTINATION_KEY);
      }
      router.replace(pendingDestination ?? response.redirectTo);
    } catch {
      setError('We could not finalize onboarding right now.');
      toast.error('We could not finalize onboarding right now.');
    }
  }

  const canComplete = state.hasAcceptedCurrentTerms || accepted;
  const showTermsAcceptanceError = !state.hasAcceptedCurrentTerms && !accepted && error === 'Please review and agree to the Terms of Service before continuing.';
  const completeButton = (
    <button
      type="button"
      onClick={handleComplete}
      disabled={completeMeta.isLoading}
      className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
    >
      {completeMeta.isLoading ? 'Saving...' : canComplete ? 'Go to dashboard' : 'Agree to continue'}
    </button>
  );

  return (
    <OnboardingCard
      step={7}
      title="You are ready to go"
      description={`Your onboarding is almost complete. ${formatConcernLabel(state.preferences?.primaryConcern)} will be easier to manage from here.`}
    >
      <div className="space-y-5">
        <div className="mx-auto mb-2 h-16 w-16 rounded-full bg-[#EBF4EE] p-1">
          <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-[#7BAE8A] text-2xl text-[#2d5c3d]">
            ✓
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
            <span className="text-sm text-[#1A2E22]">Care profile created</span>
            {statusBadge(profileCreated || state.profileCount > 0)}
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
            <span className="text-sm text-[#1A2E22]">Medication added</span>
            {statusBadge(medicationCreated || state.medicationCount > 0)}
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
            <span className="text-sm text-[#1A2E22]">Circle member invited</span>
            {statusBadge(circleInvited)}
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
            <span className="text-sm text-[#1A2E22]">Email verified</span>
            {statusBadge(state.user.emailVerified)}
          </div>
        </div>

        {!state.hasAcceptedCurrentTerms ? (
          <div className="space-y-3">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-6 transition ${
                showTermsAcceptanceError
                  ? 'border-[#c45c4a] bg-[#fdf4f2] text-[#7a3d32] ring-2 ring-[#c45c4a]/15'
                  : 'border-[#E8E0D8] bg-white text-[#5C6D5F]'
              }`}
            >
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => {
                  setAccepted(event.target.checked);
                  setError(null);
                }}
                className={`mt-1 h-4 w-4 rounded text-[#7BAE8A] focus:ring-[#7BAE8A] ${
                  showTermsAcceptanceError ? 'border-[#c45c4a]' : 'border-[#cfc3b5]'
                }`}
              />
              <span>
                I have reviewed and agree to the{' '}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#45785A] underline decoration-[#45785A]/30 underline-offset-4">
                  Terms of Service
                </a>{' '}
                and{' '}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#45785A] underline decoration-[#45785A]/30 underline-offset-4">
                  Privacy Policy
                </a>
                .
              </span>
            </label>

            <section className="rounded-xl border border-[#d8cec3] bg-[#FDF8F4] text-sm leading-6 text-[#5C6D5F]" aria-label="Terms of Service review">
              <div className="flex items-center justify-between border-b border-[#e8ded3] px-4 py-3">
                <p className="font-semibold text-[#1A2E22]">Terms of Service</p>
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a7b60]">Review</span>
              </div>
              <div className="max-h-[300px] space-y-4 overflow-y-auto px-4 py-4">
                <div>
                  <p className="font-semibold text-[#1A2E22]">Welluna Terms Summary</p>
                  <p className="mt-1">
                    Please review these key terms before finishing onboarding. The full Terms of Service and Privacy Policy are linked above.
                  </p>
                </div>
                {termsReviewItems.map((item) => (
                  <div key={item.title}>
                    <p className="font-semibold text-[#1A2E22]">{item.title}</p>
                    <p className="mt-1">{item.body}</p>
                  </div>
                ))}
                <p>
                  By continuing, you confirm that you have reviewed and agree to the Terms of Service and Privacy Policy for this account.
                </p>
              </div>
            </section>
          </div>
        ) : (
          <p className="rounded-xl border border-[#dbe7dd] bg-[#f4f8f5] px-4 py-3 text-sm text-[#28503a]">
            The current terms version is already accepted on this account.
          </p>
        )}

        {error ? (
          <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p>
        ) : null}

        <div className="border-t border-[#E8E0D8] pt-5">
          {completeButton}
        </div>
      </div>
    </OnboardingCard>
  );
}
