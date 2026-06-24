'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/layout/brand-logo';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, buildInternalUrl } from '@/lib/routes';
import { useMeQuery } from '@/store/api/authApi';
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

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
        <BrandLogo ariaLabel="WellunaCare home" priority imageClassName="w-[170px]" />

        <h1 className="mt-6 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">
          Care circle invitation
        </h1>
        <p className="mt-2 text-sm text-[#5C6D5F]">
          This invitation expires in 48 hours. After you sign in with the same email the invite was sent to, you can
          join the care circle.
        </p>

        {!token ? (
          <p className="mt-5 text-sm text-[#7a3d32]">This invite link is missing a token. Please use the full link from your email.</p>
        ) : isLoading ? (
          <p className="mt-6 text-sm text-[#5C6D5F]">Checking your secure session...</p>
        ) : !session?.authenticated ? (
          <div className="mt-6">
            <p className="text-sm text-[#1A2E22]">Sign in with the invited email, or create an account using that email.</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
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
              <div
                className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
                role="alert"
              >
                {error}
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
