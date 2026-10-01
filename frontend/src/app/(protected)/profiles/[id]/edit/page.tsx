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
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6">
        <p className="text-sm text-[#71877D]">We could not find that care profile.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6">
        <p className="text-sm text-[#71877D]">Loading care profile...</p>
      </section>
    );
  }

  if (isError || !profile) {
    return (
      <section className="rounded-[14px] border border-[#C45C4A]/30 bg-[#FDF4F2] p-5 sm:p-6">
        <p className="text-sm text-[#9B4336]">We could not load that care profile.</p>
        <Link
          href={profileRoutes.list}
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          Back to profiles
        </Link>
      </section>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6">
        <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-[#20362C] sm:text-[36px]">
          Edit care profile
        </h1>
        <p className="mt-2 max-w-2xl text-base leading-6 text-[#789086]">
          Update the profile details, emergency contacts, and health information in one place.
        </p>

        <div className="mt-6">
          <ProfileEditForm profile={profile} />
        </div>

        <p className="mt-6 text-center text-sm text-[#71877D]">
          <Link href={profileRoutes.detail(profile.id)} className="font-medium text-[#108135] underline-offset-2 hover:underline">
            Back to profile
          </Link>
        </p>
      </div>
    </div>
  );
}
