'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, buildInternalUrl } from '@/lib/routes';
import { useLogoutMutation, useMeQuery } from '@/store/api/authApi';
import { useAcceptCircleInviteMutation } from '@/store/api/circleApi';
import { profilesApi } from '@/store/api/profilesApi';
import { useAppDispatch } from '@/store/hooks';
import { setActiveProfileId } from '@/store/slices/profileSlice';

type Props = {
  token: string;
};

export function AcceptInvitePageClient({ token }: Props) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: session, isLoading } = useMeQuery();
  const [acceptInvite, { isLoading: isAccepting }] = useAcceptCircleInviteMutation();
  const [logout, logoutState] = useLogoutMutation();
  const [error, setError] = useState<string | null>(null);
  const returnPath = token ? buildInternalUrl(authRoutes.acceptInvite, { token }) : '';
  const loginHref = returnPath ? buildInternalUrl(authRoutes.userLogin, { returnTo: returnPath }) : authRoutes.userLogin;
  const signupHref = returnPath ? buildInternalUrl(authRoutes.userSignup, { returnTo: returnPath }) : authRoutes.userSignup;

  async function handleAccept() {
    setError(null);

    try {
      const response = await acceptInvite({ token }).unwrap();
      dispatch(setActiveProfileId(response.member.profileId));
      dispatch(profilesApi.util.invalidateTags([{ type: 'Profiles', id: 'LIST' }]));
      toast.success(response.message ?? 'Invitation accepted.');
      router.replace(buildInternalUrl(authRoutes.dashboard, { profileId: response.member.profileId }));
      router.refresh();
    } catch (acceptError) {
      const message = getApiErrorMessage(acceptError, 'We could not accept this invitation.');
      setError(message);
      toast.error(message);
    }
  }

  async function handleSwitchAccount() {
    try {
      await logout().unwrap();
    } catch {
      // Continue to login even if the session has already expired.
    } finally {
      router.replace(loginHref);
      router.refresh();
    }
  }

  const isWrongAccountError = error?.toLowerCase().includes('different email address');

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
        ) : isLoading ? (
          <p className="mt-6 text-sm text-[#5C6D5F]">Checking your secure session...</p>
        ) : !session?.authenticated ? (
          <div className="mt-6">
            <p className="text-sm text-[#1A2E22]">Use the email address this invitation was sent to.</p>
            <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
              If you do not have a Welluna account yet, create one and this invitation will be waiting after email
              verification.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={loginHref}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
              >
                Sign in
              </Link>
              <Link
                href={signupHref}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#7BAE8A] bg-white px-5 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
              >
                Create account
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {error ? (
              <div className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
                <p>{error}</p>
                {isWrongAccountError ? (
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    disabled={logoutState.isLoading}
                    className="mt-3 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60"
                  >
                    {logoutState.isLoading ? 'Signing out...' : 'Sign in with invited email'}
                  </button>
                ) : null}
              </div>
            ) : null}
            <button
              type="button"
              disabled={isAccepting}
              onClick={handleAccept}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60 sm:w-auto"
            >
              {isAccepting ? 'Joining care circle...' : 'Accept invitation'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
