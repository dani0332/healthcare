'use client';

import Link from 'next/link';
import { useAddProfileGate } from '@/components/profiles/add-profile-gate';
import { ProfileCreateForm } from '@/components/profiles/profile-create-form';
import { profileRoutes } from '@/lib/routes';
import { useAccountRole } from '@/lib/use-account-role';

export default function NewProfilePage() {
  const { atLimit, limit, current } = useAddProfileGate();
  const { isCaregiver } = useAccountRole();

  return (
    <main className="w-full space-y-6 pb-8 sm:pb-12">
      <header className="space-y-2">
        <h1 className="page-title">
          New care profile
        </h1>
        <p className="max-w-2xl text-sm leading-7 text-[#5C6D5F]">
          Create a secure care profile with the details you need for everyday coordination, emergency access, and future medication tracking.
        </p>
      </header>

      {/* Every button that leads here is gated, but the page is reachable by typing the
          URL. The server refuses the create either way; this is so the refusal arrives
          before the form is filled in rather than after. */}
      {isCaregiver ? (
        <section className="rounded-2xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#1A2E22]">Care profiles are added by the account holder</h2>
          <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
            You are part of a care circle, so the profiles you can see are the ones shared with
            you. Ask whoever invited you to add another.
          </p>
          <div className="mt-5">
            <Link
              href={profileRoutes.list}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]"
            >
              Back to care profiles
            </Link>
          </div>
        </section>
      ) : atLimit ? (
        <section className="rounded-2xl border border-[#E8B86D]/60 bg-[#FEF7E8] p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#7a5312]">You have reached your care profile limit</h2>
          <p className="mt-2 text-sm leading-6 text-[#7a5312]">
            Your plan includes {limit} care profile{limit === 1 ? '' : 's'} and you are using {current}. Upgrade your
            subscription to add another. Your existing profiles are unaffected and stay fully available.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/pricing"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
            >
              Upgrade subscription
            </Link>
            <Link
              href={profileRoutes.list}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#9b6a18] bg-white px-5 text-sm font-semibold text-[#7a5312] transition hover:bg-[#FDF6E6]"
            >
              Back to profiles
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <ProfileCreateForm />
          </section>

          <p className="text-center text-sm text-[#5C6D5F]">
            <Link href={profileRoutes.list} className="font-semibold text-[#108135] underline-offset-2 hover:underline">
              Back to profiles
            </Link>
          </p>
        </>
      )}
    </main>
  );
}
