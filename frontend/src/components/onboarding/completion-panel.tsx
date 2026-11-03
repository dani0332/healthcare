'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { TermsContent } from '@/components/legal/terms-content';
import { formatConcernLabel, getOnboardingStepCount, resolvePostOnboardingDestination } from '@/lib/onboarding';
import { useCompleteOnboardingMutation } from '@/store/api/onboardingApi';
import { useAppDispatch } from '@/store/hooks';
import { authSlice } from '@/store/slices/authSlice';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

const POST_ONBOARDING_DESTINATION_KEY = 'Welluna:post-onboarding-destination';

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
  // Two separate confirmations, because they are two different promises: one about this
  // person's authority over the care recipient's data, one about accepting the Terms.
  const [accepted, setAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const profileCreated = useMemo(() => searchParams.get('profile') === 'created', [searchParams]);
  const medicationCreated = useMemo(() => searchParams.get('medication') === 'created', [searchParams]);
  const circleInvited = useMemo(() => searchParams.get('circle') === 'invited', [searchParams]);
  const profileId = useMemo(() => searchParams.get('profileId') ?? state?.latestProfile?.id ?? null, [searchParams, state?.latestProfile?.id]);
  const isSelf = state?.preferences?.mode === 'self';
  const destination = useMemo(
    () => resolvePostOnboardingDestination(state?.preferences?.primaryConcern, profileId),
    [profileId, state?.preferences?.primaryConcern],
  );

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  async function handleComplete() {
    if (!consentOnRecord && (!accepted || !termsAccepted)) {
      setError('Please tick both boxes above before continuing.');
      return;
    }

    setError(null);
    try {
      const response = await completeOnboarding({
        termsVersion: state.currentTermsVersion,
        destination,
        // Sent only when it was ticked here; an account that already has it on record does
        // not re-attest just by passing through this page again.
        ...(consentOnRecord ? {} : { careAuthorityAccepted: true }),
      }).unwrap();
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

  // Both consents are already on file for an account passing back through this page, so it
  // is not asked to tick the same statement twice.
  const consentOnRecord = state.hasAcceptedCareAuthority && state.hasAcceptedCurrentTerms;
  const canComplete = consentOnRecord || (accepted && termsAccepted);
  const showConsentError = !canComplete && error === 'Please tick both boxes above before continuing.';
  const completeButton = (
    <button
      type="button"
      onClick={handleComplete}
      // Disabled until the box is ticked, rather than failing on submit: the requirement is
      // visible before the click instead of only after it.
      disabled={completeMeta.isLoading || !canComplete}
      className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#108135] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {completeMeta.isLoading ? 'Saving...' : 'Agree & Get Started'}
    </button>
  );

  return (
    <OnboardingCard
      step={isSelf ? 4 : 5}
      totalSteps={getOnboardingStepCount(state.preferences?.mode)}
      referenceStepper
      title="You are ready to go"
      description={`Your onboarding is almost complete. ${formatConcernLabel(state.preferences?.primaryConcern)} will be easier to manage from here.`}
    >
      <div className="space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-3">
            <span className="text-sm text-[#1A2E22]">Care profile created</span>
            {statusBadge(profileCreated || state.profileCount > 0)}
          </div>
          <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-3">
            <span className="text-sm text-[#1A2E22]">Medication added</span>
            {statusBadge(medicationCreated || state.medicationCount > 0)}
          </div>
          {!isSelf ? (
            <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-3">
              <span className="text-sm text-[#1A2E22]">Circle member invited</span>
              {statusBadge(circleInvited)}
            </div>
          ) : null}
          <div className="flex items-center justify-between rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-3">
            <span className="text-sm text-[#1A2E22]">Email verified</span>
            {statusBadge(state.user.emailVerified)}
          </div>
        </div>

        {!consentOnRecord ? (
          <section className="space-y-3 rounded-[10px] border border-[#d8e4dc] bg-[#f7faf8] px-5 py-5" aria-labelledby="care-authority-heading">
            <h3 id="care-authority-heading" className="font-display text-lg font-medium text-[#1A2E22]">
              One last thing
            </h3>
            <p className="text-base leading-7 text-[#43584B]">
              Welluna helps you care for the people who matter most. Before you add health information, please confirm:
            </p>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-[8px] border px-4 py-3 text-sm leading-6 transition ${
                showConsentError
                  ? 'border-[#c45c4a] bg-[#fdf4f2] text-[#7a3d32] ring-2 ring-[#c45c4a]/15'
                  : 'border-[#DDE7E1] bg-white text-[#1A2E22]'
              }`}
            >
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => {
                  setAccepted(event.target.checked);
                  setError(null);
                }}
                className={`mt-1 h-4 w-4 shrink-0 rounded text-[#3B6B4E] focus:ring-[#3B6B4E] ${
                  showConsentError ? 'border-[#c45c4a]' : 'border-[#DDE7E1]'
                }`}
              />
              <span>
                I am the care recipient, or I have the legal authority or the care recipient&rsquo;s permission to enter
                and manage their health information in Welluna.
              </span>
            </label>

            {/* Larger and darker than the xs grey it was. This is the text that explains who
                the statement above actually covers, so it is the last thing that should be
                set in fine print. */}
            <p className="text-sm leading-6 text-[#5C6D5F]">
              This includes parents and legal guardians, caregivers acting with the care recipient&rsquo;s consent, and
              those named as a health care proxy or power of attorney. You are responsible for keeping this true, and
              you should stop managing a profile if that permission is withdrawn.
            </p>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-[8px] border px-4 py-3 text-sm leading-6 transition ${
                showConsentError
                  ? 'border-[#c45c4a] bg-[#fdf4f2] text-[#7a3d32] ring-2 ring-[#c45c4a]/15'
                  : 'border-[#E8E0D8] bg-white text-[#1A2E22]'
              }`}
            >
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(event) => {
                  setTermsAccepted(event.target.checked);
                  setError(null);
                }}
                className={`mt-1 h-4 w-4 shrink-0 rounded text-[#3B6B4E] focus:ring-[#3B6B4E] ${
                  showConsentError ? 'border-[#c45c4a]' : 'border-[#DDE7E1]'
                }`}
              />
              <span>
                I have read the terms and conditions and accept the{' '}
                <a
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#315C42] underline decoration-[#315C42]/30 underline-offset-4"
                  onClick={(event) => event.stopPropagation()}
                >
                  Terms of Service
                </a>
                .
              </span>
            </label>

            <div>
              <button
                type="button"
                onClick={() => setShowTerms((open) => !open)}
                aria-expanded={showTerms}
                className="text-xs font-semibold text-[#315C42] underline decoration-[#315C42]/30 underline-offset-4"
              >
                {showTerms ? 'Hide the Terms of Service' : 'Read the Terms of Service here'}
              </button>
              {showTerms ? (
                <div className="mt-3 max-h-64 space-y-4 overflow-y-auto rounded-[8px] border border-[#d8e4dc] bg-white px-4 py-4 text-sm leading-6 text-[#5C6D5F]">
                  <TermsContent compact />
                </div>
              ) : null}
            </div>
          </section>
        ) : (
          <p className="rounded-xl border border-[#dbe7dd] bg-[#f4f8f5] px-4 py-3 text-sm text-[#28503a]">
            Your confirmation is already on file for this account.
          </p>
        )}

        {error ? (
          <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p>
        ) : null}

        <div className="space-y-3 pt-2">
          {completeButton}
          <p className="text-center text-xs leading-5 text-[#789087]">
            By continuing, you agree to our{' '}
            <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#315C42] underline decoration-[#315C42]/30 underline-offset-4">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#315C42] underline decoration-[#315C42]/30 underline-offset-4">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </OnboardingCard>
  );
}
