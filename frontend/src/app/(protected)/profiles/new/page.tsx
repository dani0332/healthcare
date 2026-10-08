'use client';

import Link from 'next/link';
import { ProfileCreateForm } from '@/components/profiles/profile-create-form';
import { profileRoutes } from '@/lib/routes';

export default function NewProfilePage() {
  return (
    <main className="w-full space-y-6 pb-8 sm:pb-12">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
          New care profile
        </h1>
        <p className="max-w-2xl text-sm leading-7 text-[#5C6D5F]">
          Create a secure care profile with the details you need for everyday coordination, emergency access, and future medication tracking.
        </p>
      </header>

      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <ProfileCreateForm />
      </section>

      <p className="text-center text-sm text-[#5C6D5F]">
        <Link href={profileRoutes.list} className="font-semibold text-[#108135] underline-offset-2 hover:underline">
          Back to profiles
        </Link>
      </p>
    </main>
  );
}
