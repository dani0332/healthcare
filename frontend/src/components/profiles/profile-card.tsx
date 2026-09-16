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
    <article className="rounded-2xl border border-[#DCE8E0] bg-white p-5 transition hover:border-[#8CBD99]">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#ebf4ee] text-xl font-semibold text-[#315C42]">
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
            <span className="rounded-full border border-[#D7E5DA] bg-[#F7FBF8] px-2.5 py-1 text-xs font-semibold text-[#315C42]">
              {bloodTypeLabels[profile.bloodType]}
            </span>
            <span className="rounded-full border border-[#D7E5DA] bg-[#F7FBF8] px-2.5 py-1 text-xs font-semibold text-[#5C6D5F]">
              {careSituationLabels[profile.careSituation]}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={profileRoutes.detail(profile.id)}
          className="rounded-lg bg-[#108135] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          Open profile
        </Link>
        <Link
          href={profileRoutes.edit(profile.id)}
          className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:border-[#8CBD99] hover:bg-[#F4F8F5]"
        >
          Edit
        </Link>
      </div>
    </article>
  );
}
