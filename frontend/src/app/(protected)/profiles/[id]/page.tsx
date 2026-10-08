'use client';

import { useParams } from 'next/navigation';
import { ProfileDetailLockedView } from '@/components/profiles/profile-detail-locked-view';
import { ProfileDetailView } from '@/components/profiles/profile-detail-view';
import { useGetProfileQuery } from '@/store/api/profilesApi';

export default function ProfileDetailPage() {
  const params = useParams<{ id: string }>();
  const profileId = params?.id?.trim() ?? '';
  const { data: profile, isLoading, isError } = useGetProfileQuery(profileId, { skip: !profileId });

  if (!profileId) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6">
        <p className="text-sm text-[#5c6d5f]">We could not find that care profile.</p>
      </section>
    );
  }

  return (
    <div className="space-y-12">
      <section>
        <ProfileDetailLockedView profileId={profileId} profile={profile ?? null} />
      </section>

      <section className="border-t border-[#DCE8E0] pt-10">
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Old Layout</p>
        {isLoading ? (
          <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-sm text-[#5c6d5f]">Loading care profile...</p>
          </section>
        ) : isError || !profile ? (
          <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-sm text-[#9b4336]">We could not load that care profile.</p>
          </section>
        ) : (
          <ProfileDetailView profile={profile} />
        )}
      </section>
    </div>
  );
}
