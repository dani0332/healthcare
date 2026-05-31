'use client';

import Link from 'next/link';
import { profileRoutes } from '@/lib/routes';
import { bloodTypeLabels, careSituationLabels, formatDateLong, formatProfileSubtitle, initialsFromName, profileGenderLabels } from '@/lib/profiles';
import type { CareProfile } from '@/types/profiles';

type Props = {
  profile: CareProfile;
};

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{label}</p>
      <p className="mt-2 text-base font-semibold text-[#1a2e22]">{value}</p>
    </div>
  );
}

export function ProfileDetailView({ profile }: Props) {
  const subtitle = formatProfileSubtitle(profile);

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.35rem] bg-[#ebf4ee] text-3xl font-semibold text-[#4a7a5c]">
              {profile.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt={profile.fullName} className="h-full w-full object-cover" />
              ) : (
                initialsFromName(profile.fullName)
              )}
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profile overview</p>
              <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
                {profile.fullName}
              </h1>
              <p className="mt-2 text-sm text-[#5c6d5f]">{subtitle}</p>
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
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {profileGenderLabels[profile.gender]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={profileRoutes.edit(profile.id)}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              Edit profile
            </Link>
            <Link
              href={profileRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to profiles
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <InfoPill label="Date of birth" value={formatDateLong(profile.dateOfBirth)} />
        <InfoPill label="ZIP code" value={profile.zipCode ?? 'Not set'} />
        <InfoPill label="Emergency contact" value={profile.emergencyContactName ?? 'Not set'} />
        <InfoPill label="Primary doctor" value={profile.primaryCareDoctor ?? 'Not set'} />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Health summary</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Medical conditions</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.medicalConditions.length > 0 ? (
                  profile.medicalConditions.map((item) => (
                    <span key={item} className="rounded-full bg-[#ebf4ee] px-3 py-1 text-xs font-semibold text-[#4a7a5c]">
                      {item}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#5c6d5f]">None recorded</span>
                )}
              </div>
            </div>

            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Allergies</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.allergies.length > 0 ? (
                  profile.allergies.map((item) => (
                    <span key={item} className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-semibold text-[#9b4336]">
                      {item}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#5c6d5f]">None recorded</span>
                )}
              </div>
            </div>
          </div>

          {profile.notes?.trim() ? (
            <div className="mt-4 rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Notes</p>
              <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">{profile.notes}</p>
            </div>
          ) : null}

          {profile.pinnedNotes?.trim() ? (
            <div className="mt-4 rounded-[1.35rem] border border-[#7BAE8A]/25 bg-[#EBF4EE] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4A7A5C]">Pinned notes</p>
              <p className="mt-2 text-sm leading-7 text-[#1a2e22]">{profile.pinnedNotes}</p>
            </div>
          ) : null}
        </article>

        <aside className="space-y-4">
          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Emergency details</p>
            <div className="mt-4 space-y-3 text-sm leading-6 text-[#5c6d5f]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Contact name</p>
                <p className="mt-1">{profile.emergencyContactName ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Contact phone</p>
                <p className="mt-1">{profile.emergencyContactPhone ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Relationship</p>
                <p className="mt-1">{profile.emergencyContactRelationship ?? 'Not set'}</p>
              </div>
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-[#fdfaf7] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Medical access</p>
            <div className="mt-4 space-y-3 text-sm leading-6 text-[#5c6d5f]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Primary care doctor</p>
                <p className="mt-1">{profile.primaryCareDoctor ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Doctor phone</p>
                <p className="mt-1">{profile.primaryCareDoctorPhone ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Insurance</p>
                <p className="mt-1">{profile.insuranceProvider ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Policy number</p>
                <p className="mt-1">{profile.insurancePolicyNumber ?? 'Not set'}</p>
              </div>
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#7BAE8A]/20 bg-[#EBF4EE] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">HIPAA-aligned access</p>
            <p className="mt-3 text-sm leading-7 text-[#1a2e22]">
              This profile is only visible behind authenticated, owner-checked routes. Photo storage uses Cloudinary once your settings are configured.
            </p>
          </article>
        </aside>
      </section>
    </div>
  );
}
