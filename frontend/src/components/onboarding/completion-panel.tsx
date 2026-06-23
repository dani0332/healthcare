'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { formatConcernLabel, resolvePostOnboardingDestination } from '@/lib/onboarding';
import { useCompleteOnboardingMutation } from '@/store/api/onboardingApi';
import { useAppDispatch } from '@/store/hooks';
import { authSlice } from '@/store/slices/authSlice';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

const POST_ONBOARDING_DESTINATION_KEY = 'wellunacare:post-onboarding-destination';

function statusBadge(done: boolean) {
  return done ? (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4EE] text-[#2d5c3d]">✓</span>
  ) : (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eef0f2] text-[#8A9A8D]">-</span>
  );
}

export function CompletionPanel() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const { state, isLoading } = useOnboardingStep('done', '/onboarding/done', { allowCompleted: true });
  const [completeOnboarding, completeMeta] = useCompleteOnboardingMutation();
  const [accepted, setAccepted] = useState(false);
  const [termsRead, setTermsRead] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const termsFrameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.source === termsFrameRef.current?.contentWindow &&
        event.data?.type === 'wellunacare:terms-read'
      ) {
        setTermsRead(true);
        setError(null);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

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
    if (!state.hasAcceptedCurrentTerms && (!accepted || !termsRead)) {
      setError('Please open the Terms of Service and scroll to the end before continuing.');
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

  const canComplete = state.hasAcceptedCurrentTerms || (accepted && termsRead);

  return (
    <OnboardingCard
      step={7}
      title="You are ready to go"
      description={`Your onboarding is almost complete. ${formatConcernLabel(state.preferences?.primaryConcern)} will be easier to manage from here.`}
      footer={canComplete ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleComplete}
            disabled={completeMeta.isLoading}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
          >
            {completeMeta.isLoading ? 'Saving...' : 'Save and continue'}
          </button>
        </div>
      ) : undefined}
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
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm leading-6 text-[#5C6D5F]">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => {
                  setAccepted(event.target.checked);
                  setTermsRead(false);
                  setError(null);
                }}
                className="mt-1 h-4 w-4 rounded border-[#cfc3b5] text-[#7BAE8A] focus:ring-[#7BAE8A]"
              />
              <span>
                I want to review and agree to the <span className="font-semibold text-[#45785A]">Terms of Service</span> and{' '}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#45785A] underline decoration-[#45785A]/30 underline-offset-4">
                  Privacy Policy
                </a>
                .
              </span>
            </label>

            {accepted ? (
              <section className="overflow-hidden rounded-xl border border-[#d8cec3] bg-white" aria-label="Terms of Service review">
                <div className="flex items-center justify-between border-b border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
                  <p className="text-sm font-semibold text-[#1A2E22]">Terms of Service</p>
                  <span className={`text-xs font-medium ${termsRead ? 'text-[#2d6a4f]' : 'text-[#8A6E4C]'}`}>
                    {termsRead ? 'Read to the end' : 'Scroll to the end'}
                  </span>
                </div>
                <iframe
                  ref={termsFrameRef}
                  src="/terms"
                  title="WellunaCare Terms of Service"
                  className="h-[420px] w-full bg-[#F3EEE8]"
                />
              </section>
            ) : null}
          </div>
        ) : (
          <p className="rounded-xl border border-[#dbe7dd] bg-[#f4f8f5] px-4 py-3 text-sm text-[#28503a]">
            The current terms version is already accepted on this account.
          </p>
        )}

        {error ? (
          <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p>
        ) : null}
      </div>
    </OnboardingCard>
  );
}
