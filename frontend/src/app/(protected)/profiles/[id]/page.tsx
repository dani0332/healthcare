'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ProfileDetailView } from '@/components/profiles/profile-detail-view';
import { useGetProfileQuery } from '@/store/api/profilesApi';
import { profileRoutes } from '@/lib/routes';

export default function ProfileDetailPage() {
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

  return <ProfileDetailView profile={profile} />;
}
