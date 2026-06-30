'use client';

import Link from 'next/link';
import { profileRoutes } from '@/lib/routes';
import { formatProfileSubtitle, bloodTypeLabels, careSituationLabels } from '@/lib/profiles';
import type { CareProfileSummary } from '@/types/profiles';
import { ProfileAvatarPlaceholder } from './profile-avatar-placeholder';

type Props = {
  profile: CareProfileSummary;
};

export function ProfileCard({ profile }: Props) {
  const subtitle = formatProfileSubtitle(profile);

  return (
    <article className="rounded-[1.5rem] border border-[#e8e0d8] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)] transition hover:-translate-y-px">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#ebf4ee] text-xl font-semibold text-[#4a7a5c]">
          {profile.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.photoUrl} alt={profile.fullName} className="h-full w-full object-cover" />
          ) : (
            <ProfileAvatarPlaceholder />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1a2e22]">{profile.fullName}</p>
          <p className="mt-1 text-sm text-[#5c6d5f]">{subtitle}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full bg-[#ebf4ee] px-2.5 py-1 text-xs font-semibold text-[#4a7a5c]">
              {profile.isSelf ? 'Self' : 'Care profile'}
            </span>
            <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
              {bloodTypeLabels[profile.bloodType]}
            </span>
            <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
              {careSituationLabels[profile.careSituation]}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={profileRoutes.detail(profile.id)}
          className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
        >
          Open profile
        </Link>
        <Link
          href={profileRoutes.edit(profile.id)}
          className="rounded-full border border-[#e6ddd3] bg-white px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
        >
          Edit
        </Link>
      </div>
    </article>
  );
}
