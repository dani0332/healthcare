'use client';

import Link from 'next/link';
import { profileRoutes } from '@/lib/routes';
import { formatProfileSubtitle, bloodTypeLabels, careSituationLabels } from '@/lib/profiles';
import type { CareProfileSummary } from '@/types/profiles';
import { ProfileAvatarPlaceholder } from './profile-avatar-placeholder';

type Props = {
  profile: CareProfileSummary;
  /** True when this is the profile the account opens on. */
  isDefault?: boolean;
  /** Omitted where choosing a default is not offered, such as with a single profile. */
  onMakeDefault?: (profileId: string) => void;
  isSavingDefault?: boolean;
};

export function ProfileCard({ profile, isDefault = false, onMakeDefault, isSavingDefault = false }: Props) {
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
          <p className="font-display text-xl text-[#1a2e22]">{profile.fullName}</p>
          <p className="mt-1 text-sm text-[#5c6d5f]">{subtitle}</p>
          {/* Said here as well as on the profile itself: somebody scanning the list needs
              to know which records are parked without opening each one. */}
          {profile.isArchived ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F3EFE7] px-2.5 py-1 text-xs font-semibold text-[#7A6A4F]">
              Archived · read-only
            </p>
          ) : null}
          {isDefault ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#EBF4EE] px-2.5 py-1 text-xs font-semibold text-[#0B6B2E]">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z" /></svg>
              Opens by default
            </p>
          ) : null}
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
        {/* An archived profile cannot be edited and cannot be the one the account opens on.
            The server refuses both; offering them here would only send somebody to a form
            that will not save, or to a default that cannot be honoured. */}
        {profile.isArchived ? null : (
          <Link
            href={profileRoutes.edit(profile.id)}
            className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:border-[#8CBD99] hover:bg-[#F4F8F5]"
          >
            Edit
          </Link>
        )}
        {onMakeDefault && !isDefault && !profile.isArchived ? (
          <button
            type="button"
            onClick={() => onMakeDefault(profile.id)}
            disabled={isSavingDefault}
            className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:border-[#8CBD99] hover:bg-[#F4F8F5] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Make default
          </button>
        ) : null}
      </div>
    </article>
  );
}
