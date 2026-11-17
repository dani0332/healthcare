'use client';

import { useParams } from 'next/navigation';
import { ArchivedProfileBanner } from '@/components/profiles/archived-profile-banner';
import { ProfileDetailLockedView } from '@/components/profiles/profile-detail-locked-view';
import { useGetProfileQuery } from '@/store/api/profilesApi';

export default function ProfileDetailPage() {
  const params = useParams<{ id: string }>();
  const profileId = params?.id?.trim() ?? '';
  const { data: profile, isError } = useGetProfileQuery(profileId, { skip: !profileId });

  if (!profileId) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6">
        <p className="text-sm text-[#5c6d5f]">We could not find that care profile.</p>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-6">
        <p className="text-sm text-[#A9293D]">We could not load that care profile.</p>
      </section>
    );
  }

  // The view renders its own loading state per card, so there is nothing to gate here.
  return (
    <>
      {/* Above the record, not inside it: every control below is already disabled by the
          server, and an explanation underneath them would be found second. */}
      {profile?.isArchived ? (
        <ArchivedProfileBanner profileId={profile.id} profileName={profile.fullName} />
      ) : null}
      <ProfileDetailLockedView profileId={profileId} profile={profile ?? null} />
    </>
  );
}
