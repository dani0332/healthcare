'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, buildInternalUrl, profileRoutes } from '@/lib/routes';
import { useLogoutMutation, useMeQuery } from '@/store/api/authApi';
import { useAcceptCircleInviteMutation, useGetCircleInvitePreviewQuery } from '@/store/api/circleApi';
import { profilesApi } from '@/store/api/profilesApi';
import { usersApi, useAcceptTermsMutation } from '@/store/api/usersApi';
import { clearSession, setSession } from '@/store/slices/authSlice';
import { useAppDispatch } from '@/store/hooks';
import { setActiveProfileId } from '@/store/slices/profileSlice';

type Props = {
  token: string;
  /** Set on the link we send people back to after signing in or signing up. */
  accepted?: boolean;
};

/**
 * Where the terms tick is remembered while the invitee goes off to sign in or sign up.
 *
 * They agree before they leave this page, so they should not be asked again when they come
 * back to it with a session. Session storage, not the URL: a flag in a link is an assertion
 * anybody can type, and this one records a person's consent.
 */
const CONSENT_KEY = 'welluna.invite.consent';

function rememberConsent(token: string) {
  try {
    window.sessionStorage.setItem(CONSENT_KEY, token);
  } catch {
    // A browser with storage blocked simply asks again on return, which is no worse than
    // the alternative and no less correct.
  }
}

function consentRemembered(token: string) {
  try {
    return window.sessionStorage.getItem(CONSENT_KEY) === token;
  } catch {
    return false;
  }
}

function forgetConsent() {
  try {
    window.sessionStorage.removeItem(CONSENT_KEY);
  } catch {
    // Nothing to clear.
  }
}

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

  const returnPath = token ? buildInternalUrl(authRoutes.acceptInvite, { token, accepted: '1' }) : '';
  const currentUserEmail = session?.user?.email?.trim().toLowerCase() ?? '';
  const invitedEmail = invitePreview?.email?.trim().toLowerCase() ?? '';
  const maskedEmail = invitePreview?.maskedEmail ?? '';
  const isWrongAccount = Boolean(session?.authenticated && invitedEmail && currentUserEmail && invitedEmail !== currentUserEmail);

  const invitePreviewMessage = useMemo(() => {
    if (!invitePreviewError) return null;
    return getApiErrorMessage(invitePreviewError, 'This invite link is invalid.');
  }, [invitePreviewError]);

  /**
   * A spent link opened by the person who spent it is not an error.
   *
   * They accepted, signed in, and came back to the link in their email -- usually trying to
   * reach the care profile it gave them. Telling them "this invite link has already been
   * used" in red is both unwelcoming and a dead end, which is what was reported.
   */
  const alreadyHasAccess = Boolean(
    invitePreview?.status === 'used' &&
      session?.authenticated &&
      invitePreview.acceptedByUserId &&
      invitePreview.acceptedByUserId === session.user?.id,
  );
  const inviteUnavailableMessage =
    invitePreview?.status === 'expired'
      ? 'This invite link has expired. Please request a new invitation.'
      : invitePreview?.status === 'used' && !alreadyHasAccess
        ? 'This invite link has already been used.'
        : null;
  const isCheckingInvite = isLoading || isFetching || isInvitePreviewLoading;

  /** Accept, then land on the care profile the invitation was for. */
  const runAccept = useCallback(async () => {
    if (acceptStartedRef.current || hasAcceptedInvite) return;
    acceptStartedRef.current = true;

    try {
      // Recorded against the account with a version and a timestamp, by the server.
      await acceptTerms({}).unwrap();
      const response = await acceptInvite({ token }).unwrap();
      forgetConsent();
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
        // The local session was already marked complete above; keep the user moving.
      }
      dispatch(profilesApi.util.invalidateTags([{ type: 'Profiles', id: 'LIST' }]));
      toast.dismiss();
      toast.success(response.message ?? 'Invitation accepted.');
      router.replace(profileRoutes.detail(response.member.profileId));
      router.refresh();
    } catch (acceptError) {
      acceptStartedRef.current = false;
      const message = getApiErrorMessage(acceptError, 'We could not accept this invitation.');
      setError(message);
      toast.dismiss();
      toast.error(message);
    }
  }, [acceptInvite, acceptTerms, dispatch, hasAcceptedInvite, router, session, token]);

  /**
   * Coming back from signing in or signing up, with the terms already agreed to.
   *
   * The accept screen is not shown again: it was answered before they left. This is what
   * "the accept prompt never appears for an accepted invite" means in practice -- they land
   * on the care profile.
   */
  const shouldAutoAccept = Boolean(
    accepted &&
      session?.authenticated &&
      !isWrongAccount &&
      invitePreview?.status === 'ready' &&
      !hasAcceptedInvite &&
      typeof window !== 'undefined' &&
      consentRemembered(token),
  );

  useEffect(() => {
    if (shouldAutoAccept) {
      void runAccept();
    }
  }, [runAccept, shouldAutoAccept]);

  /**
   * The system decides where to send them: sign in if the invited address has an account,
   * sign up if it does not. They are never asked to choose.
   */
  const continueWithoutSession = useCallback(() => {
    if (!invitePreview) return;
    rememberConsent(token);

    const destination = invitePreview.hasAccount
      ? buildInternalUrl(authRoutes.userLogin, { returnTo: returnPath, email: invitePreview.email })
      : buildInternalUrl(authRoutes.userSignup, {
          returnTo: returnPath,
          email: invitePreview.email,
          inviteToken: token,
        });

    router.push(destination);
  }, [invitePreview, returnPath, router, token]);

  const handleAccept = useCallback(async () => {
    setError(null);

    if (!termsAccepted) {
      // The button is disabled until the box is ticked; this is the belt to that's braces.
      const message = 'Please agree to the Terms and Conditions and Privacy Policy to continue.';
      setError(message);
      return;
    }

    if (inviteUnavailableMessage) {
      setError(inviteUnavailableMessage);
      return;
    }

    if (isWrongAccount) {
      rememberConsent(token);
      try {
        await logout().unwrap();
      } catch {
        // The local session still needs to move to the invited-email flow.
      } finally {
        dispatch(clearSession());
        continueWithoutSession();
      }
      return;
    }

    if (!session?.authenticated) {
      continueWithoutSession();
      return;
    }

    await runAccept();
  }, [continueWithoutSession, dispatch, inviteUnavailableMessage, isWrongAccount, logout, runAccept, session, termsAccepted, token]);

  const busy = isAccepting || acceptTermsState.isLoading || logoutState.isLoading;
  const showPrompt =
    Boolean(token) &&
    !hasAcceptedInvite &&
    !alreadyHasAccess &&
    !isCheckingInvite &&
    !invitePreviewMessage &&
    !inviteUnavailableMessage &&
    !shouldAutoAccept;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7FBF8] px-4 py-8 text-[#1A2E22] sm:px-6 sm:py-12 lg:py-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-[#0B8738]" aria-hidden />
      <div className="relative w-full max-w-2xl">
        <div className="mb-5 flex items-center justify-between gap-4 px-1 sm:mb-6">
          <BrandLogo ariaLabel="Welluna home" priority imageClassName="w-[174px] sm:w-[184px]" />
          <span className="hidden rounded-full border border-[#C9DED0] bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#08712F] sm:inline-flex">
            Care circle
          </span>
        </div>

        <div className="rounded-2xl border border-[#DCE8E0] border-t-4 border-t-[#0B8738] bg-white px-5 py-7 shadow-[0_18px_50px_rgba(26,46,34,0.08)] sm:px-8 sm:py-9 lg:px-10 lg:py-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#08712F]">You&apos;re invited</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[#1A2E22] sm:text-4xl">
            Care circle invitation
          </h1>
          {invitePreview?.profileName && invitePreview.status === 'ready' ? (
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#5C6D5F] sm:text-base">
              You have been invited to join {invitePreview.profileName}&apos;s care circle
              {maskedEmail ? (
                <>
                  {' '}
                  as <span className="font-semibold text-[#1A2E22]">{maskedEmail}</span>
                </>
              ) : null}
              . This invitation expires in 48 hours.
            </p>
          ) : (
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#5C6D5F] sm:text-base">
              This invitation expires in 48 hours and can only be used by the address it was sent to.
            </p>
          )}

          {!token ? (
            <p className="mt-7 rounded-xl border border-[#C45C4A]/25 bg-[#FFF8F6] px-4 py-3 text-sm leading-6 text-[#7A3D32]" role="alert">
              This invite link is missing a token. Please use the full link from your email.
            </p>
          ) : hasAcceptedInvite || shouldAutoAccept ? (
            <p className="mt-7 rounded-xl border border-[#C9DED0] bg-[#F1F8F3] px-4 py-3 text-sm leading-6 text-[#08712F]" role="status">
              Joining {invitePreview?.profileName ?? 'the care circle'}...
            </p>
          ) : alreadyHasAccess ? (
            <div className="mt-7 rounded-xl border border-[#C9DED0] bg-[#F1F8F3] px-4 py-4" role="status">
              <p className="text-sm font-semibold text-[#08712F]">You already have access</p>
              <p className="mt-1 text-sm leading-6 text-[#2F5A3E]">
                This invitation has been accepted, and {invitePreview?.profileName ?? 'the care profile'} is already
                shared with you.
              </p>
              <Link
                href={profileRoutes.detail(invitePreview?.profileId ?? '')}
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
              >
                Open {invitePreview?.profileName ?? 'care profile'}
              </Link>
            </div>
          ) : isCheckingInvite ? (
            <p className="mt-7 rounded-xl border border-[#DCE8E0] bg-[#F7FBF8] px-4 py-3 text-sm leading-6 text-[#5C6D5F]" role="status">
              Checking your secure session...
            </p>
          ) : invitePreviewMessage || inviteUnavailableMessage ? (
            <div className="mt-7 rounded-xl border border-[#C45C4A]/25 bg-[#FFF8F6] px-4 py-3 text-sm leading-6 text-[#7A3D32]" role="alert">
              {invitePreviewMessage ?? inviteUnavailableMessage}
            </div>
          ) : null}

          {showPrompt ? (
            <div className="mt-8 space-y-5 border-t border-[#E8F0EA] pt-6">
              {isWrongAccount ? (
                <div className="rounded-xl border border-[#E8B86D]/50 bg-[#FEF7E8] px-4 py-3 text-sm leading-6 text-[#7A5B24]" role="status">
                  You are signed in as {session?.user?.email}. This invitation was sent to {maskedEmail}. Accepting will
                  sign you out so you can continue with that address.
                </div>
              ) : null}

              {error ? (
                <div className="rounded-xl border border-[#C45C4A]/25 bg-[#FFF8F6] px-4 py-3 text-sm leading-6 text-[#7A3D32]" role="alert">
                  <p>{error}</p>
                </div>
              ) : null}

              <label className="flex items-start gap-3 rounded-xl border border-[#DCE8E0] bg-[#F7FBF8] px-4 py-3.5 text-sm leading-6 text-[#5C6D5F]">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => {
                    setTermsAccepted(event.target.checked);
                    if (event.target.checked) setError(null);
                  }}
                  className="mt-1 h-4 w-4 rounded border-[#B8D9C2] text-[#08712F] focus:ring-[#0B8738]"
                />
                <span>
                  I agree to the{' '}
                  <Link
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#08712F] underline decoration-[#08712F]/40 decoration-2 underline-offset-4"
                  >
                    Terms and Conditions
                  </Link>{' '}
                  and{' '}
                  <Link
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#08712F] underline decoration-[#08712F]/40 decoration-2 underline-offset-4"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                type="button"
                disabled={busy || !termsAccepted}
                onClick={handleAccept}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#0B8738] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/20 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {busy ? 'Please wait...' : 'Accept invitation'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
