'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ProfileEditForm } from '@/components/profiles/profile-edit-form';
import { useGetProfileQuery } from '@/store/api/profilesApi';
import { profileRoutes } from '@/lib/routes';

export default function EditProfilePage() {
  const params = useParams<{ id: string }>();
  const profileId = params?.id?.trim() ?? '';
  const { data: profile, isLoading, isError } = useGetProfileQuery(profileId, {
    skip: !profileId,
  });

  if (!profileId) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">We could not find that care profile.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">Loading care profile...</p>
      </section>
    );
  }

  if (isError || !profile) {
    return (
      <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#9b4336]">We could not load that care profile.</p>
        <Link
          href={profileRoutes.list}
          className="mt-4 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Back to profiles
        </Link>
      </section>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Edit care profile
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Update the profile details, emergency contacts, and health information without leaving the secure workspace.
        </p>

        <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
          <ProfileEditForm profile={profile} />
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={profileRoutes.detail(profile.id)} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to profile
          </Link>
        </p>
      </div>
    </div>
  );
}
