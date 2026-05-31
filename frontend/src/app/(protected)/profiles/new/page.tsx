'use client';

import Link from 'next/link';
import { ProfileCreateForm } from '@/components/profiles/profile-create-form';
import { profileRoutes } from '@/lib/routes';

export default function NewProfilePage() {
  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          New care profile
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Create a secure care profile with the details you need for everyday coordination, emergency access, and future medication tracking.
        </p>

        <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
          <ProfileCreateForm />
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={profileRoutes.list} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to profiles
          </Link>
        </p>
      </div>
    </div>
  );
}
