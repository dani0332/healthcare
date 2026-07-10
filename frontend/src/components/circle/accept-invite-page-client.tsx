'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, buildInternalUrl } from '@/lib/routes';
import { useLogoutMutation, useMeQuery } from '@/store/api/authApi';
import { useAcceptCircleInviteMutation, useGetCircleInvitePreviewQuery } from '@/store/api/circleApi';
import { profilesApi } from '@/store/api/profilesApi';
import { usersApi, useAcceptTermsMutation } from '@/store/api/usersApi';
import { clearSession, setSession } from '@/store/slices/authSlice';
import { useAppDispatch } from '@/store/hooks';
import { setActiveProfileId } from '@/store/slices/profileSlice';

type Props = {
  token: string;
  accepted?: boolean;
};

export function AcceptInvitePageClient({ token, accepted = false }: Props) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: session, isFetching, isLoading } = useMeQuery(undefined, { refetchOnMountOrArgChange: true });
  const acceptStartedRef = useRef(false);
  const [hasAcceptedInvite, setHasAcceptedInvite] = useState(false);
  const {
    data: invitePreview,
    error: invitePreviewError,
    isLoading: isInvitePreviewLoading,
  } = useGetCircleInvitePreviewQuery(token, { skip: !token || hasAcceptedInvite });
  const [acceptInvite, { isLoading: isAccepting }] = useAcceptCircleInviteMutation();
  const [acceptTerms, acceptTermsState] = useAcceptTermsMutation();
  const [logout, logoutState] = useLogoutMutation();
  const [error, setError] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showAuthChoices, setShowAuthChoices] = useState(accepted);
  const acceptedReturnPath = token ? buildInternalUrl(authRoutes.acceptInvite, { token, accepted: '1' }) : '';
  const loginHref = acceptedReturnPath ? buildInternalUrl(authRoutes.userLogin, { returnTo: acceptedReturnPath }) : authRoutes.userLogin;
  const signupHref = acceptedReturnPath ? buildInternalUrl(authRoutes.userSignup, { returnTo: acceptedReturnPath }) : authRoutes.userSignup;
  const currentUserEmail = session?.user?.email?.trim().toLowerCase() ?? '';
  const invitedEmail = invitePreview?.email?.trim().toLowerCase() ?? '';
  const isWrongAccount = Boolean(session?.authenticated && invitedEmail && currentUserEmail && invitedEmail !== currentUserEmail);
  const invitePreviewMessage = useMemo(() => {
    if (!invitePreviewError) return null;
    return getApiErrorMessage(invitePreviewError, 'This invite link is invalid.');
  }, [invitePreviewError]);
  const inviteUnavailableMessage =
    invitePreview?.status === 'expired'
      ? 'This invite link has expired. Please request a new invitation.'
      : invitePreview?.status === 'used'
        ? 'This invite link has already been used.'
        : null;
  const isCheckingInvite = isLoading || isFetching || isInvitePreviewLoading;

  const handleAccept = useCallback(async () => {
    setError(null);

    if (!session?.authenticated) {
      setShowAuthChoices(true);
      return;
    }

    if (isWrongAccount) {
      try {
        await logout().unwrap();
      } catch {
        // The local session still needs to move to the invited-email flow.
      } finally {
        dispatch(clearSession());
        setShowAuthChoices(true);
      }
      return;
    }

    if (inviteUnavailableMessage) {
      setError(inviteUnavailableMessage);
      return;
    }

    if (!termsAccepted) {
      const message = 'Please accept the Terms of Service to continue.';
      setError(message);
      toast.error(message);
      return;
    }

    if (acceptStartedRef.current || hasAcceptedInvite) {
      return;
    }

    acceptStartedRef.current = true;

    try {
      await acceptTerms({}).unwrap();
      const response = await acceptInvite({ token }).unwrap();
      setHasAcceptedInvite(true);
      dispatch(setActiveProfileId(response.member.profileId));
      if (session?.user) {
        dispatch(
          setSession({
            ...session.user,
            preferences: {
              ...(session.user.preferences ?? {
                mode: 'caregiver',
                notificationSettings: {},
                primaryConcern: null,
                onboardingChecklistDismissed: false,
              }),
              onboardingCompleted: true,
            },
          }),
        );
      }
      try {
        const refreshedUser = await dispatch(usersApi.endpoints.getMe.initiate(undefined, { forceRefetch: true })).unwrap();
        dispatch(setSession(refreshedUser));
      } catch {
        // The local session was already marked as complete above; keep the user moving to the shared dashboard.
      }
      dispatch(profilesApi.util.invalidateTags([{ type: 'Profiles', id: 'LIST' }]));
      toast.dismiss();
      toast.success(response.message ?? 'Invitation accepted.');
      router.replace(buildInternalUrl(authRoutes.dashboard, { profileId: response.member.profileId }));
      router.refresh();
    } catch (acceptError) {
      acceptStartedRef.current = false;
      const message = getApiErrorMessage(acceptError, 'We could not accept this invitation.');
      setError(message);
      toast.dismiss();
      toast.error(message);
    }
  }, [acceptInvite, acceptTerms, dispatch, hasAcceptedInvite, inviteUnavailableMessage, isWrongAccount, logout, router, session, termsAccepted, token]);

  const displayedError =
    hasAcceptedInvite
      ? null
      : error ??
        invitePreviewMessage ??
        inviteUnavailableMessage;
  const needsAuthForInvite = showAuthChoices && (!session?.authenticated || isWrongAccount);
  const canAcceptInvite = Boolean(token && session?.authenticated && invitePreview?.status === 'ready' && !isWrongAccount);
  const canClearWrongSession = Boolean(token && session?.authenticated && invitePreview?.status === 'ready' && isWrongAccount);

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
        <BrandLogo ariaLabel="Welluna home" priority imageClassName="w-[170px]" />

        <h1 className="mt-6 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">
          Care circle invitation
        </h1>
        <p className="mt-2 text-sm text-[#5C6D5F]">
          This invitation expires in 48 hours. Sign in or create a Welluna account with the email that received this
          invitation to join the care circle.
        </p>

        {!token ? (
          <p className="mt-5 text-sm text-[#7a3d32]">This invite link is missing a token. Please use the full link from your email.</p>
        ) : hasAcceptedInvite ? (
          <p className="mt-6 text-sm text-[#5C6D5F]">Invitation accepted. Taking you to your dashboard...</p>
        ) : isCheckingInvite ? (
          <p className="mt-6 text-sm text-[#5C6D5F]">Checking your secure session...</p>
        ) : invitePreviewMessage || inviteUnavailableMessage ? (
          <div className="mt-6 rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
            {invitePreviewMessage ?? inviteUnavailableMessage}
          </div>
        ) : needsAuthForInvite || !session?.authenticated ? (
          <div className="mt-6">
            {needsAuthForInvite || showAuthChoices ? (
              <>
                <p className="text-sm text-[#1A2E22]">Use the email address this invitation was sent to.</p>
                <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
                  If you do not have a Welluna account yet, create one and verify your email. The invitation will be
                  accepted automatically after verification.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={loginHref}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href={signupHref}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#3B6B4E] bg-white px-5 py-2.5 text-sm font-semibold text-[#315C42] transition hover:bg-[#EBF4EE]"
                  >
                    Create account
                  </Link>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={handleAccept}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42] sm:w-auto"
              >
                Accept invitation
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {displayedError ? (
              <div className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
                <p>{displayedError}</p>
              </div>
            ) : null}
            {canAcceptInvite || canClearWrongSession ? (
              <>
                {canAcceptInvite ? (
                  <label className="flex items-start gap-3 rounded-2xl border border-[#E8E0D8] bg-[#FFFDFB] px-4 py-3 text-sm leading-6 text-[#5C6D5F]">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => {
                        setTermsAccepted(event.target.checked);
                        if (event.target.checked && error === 'Please accept the Terms of Service to continue.') {
                          setError(null);
                        }
                      }}
                      className="mt-1 h-4 w-4 rounded border-[#C9D8CC] text-[#315C42] focus:ring-[#3B6B4E]"
                    />
                    <span>
                      I have reviewed and agree to the{' '}
                      <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
                        Terms of Service
                      </Link>
                      .
                    </span>
                  </label>
                ) : null}
                <button
                  type="button"
                  disabled={isAccepting || acceptTermsState.isLoading || logoutState.isLoading}
                  onClick={handleAccept}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:opacity-60 sm:w-auto"
                >
                  {isAccepting || acceptTermsState.isLoading || logoutState.isLoading ? 'Please wait...' : 'Accept invitation'}
                </button>
              </>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}
