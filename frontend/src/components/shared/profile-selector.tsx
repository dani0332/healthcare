'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export type ProfileSelectorProfile = {
  id: string;
  full_name: string;
  date_of_birth: string | null;
};

type ProfileSelectorProps = {
  profiles: ProfileSelectorProfile[];
  selectedProfileId: string;
  onChange: (profileId: string) => void;
};

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  if (parts.length === 1 && parts[0]!.length >= 2) return parts[0]!.slice(0, 2).toUpperCase();
  return (name.slice(0, 2) || '?').toUpperCase();
}

function formatAgeOrDob(dateOfBirth: string | null) {
  if (!dateOfBirth?.trim()) return '';
  const raw = dateOfBirth.trim();
  const date = /\d{4}-\d{2}-\d{2}/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw);
  if (Number.isNaN(date.getTime())) return '';

  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const monthDelta = today.getMonth() - date.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < date.getDate())) age -= 1;
  if (age >= 0 && age < 130) return `Age ${age}`;

  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ProfileSelector({ profiles, selectedProfileId, onChange }: ProfileSelectorProps) {
  if (profiles.length <= 1) return null;

  return (
    <div
      className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="list"
      aria-label="Choose care profile"
    >
      {profiles.map((profile) => {
        const selected = profile.id === selectedProfileId;
        const subtitle = formatAgeOrDob(profile.date_of_birth);
        return (
          <button
            key={profile.id}
            type="button"
            role="listitem"
            onClick={() => onChange(profile.id)}
            className={`flex min-w-[200px] max-w-[240px] shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-200 ${
              selected
                ? 'border-[#7BAE8A] bg-[#EBF4EE] shadow-sm ring-1 ring-[#7BAE8A]/25'
                : 'border-[#E8E0D8] bg-white hover:border-[#7BAE8A]/45'
            }`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A]/25 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-sm font-semibold text-[#2d5c3d]" aria-hidden>
              {initialsFromName(profile.full_name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-base font-medium tracking-[-0.02em] text-[#1A2E22]">
                {profile.full_name}
              </span>
              {subtitle ? <span className="mt-0.5 block text-xs text-[#5C6D5F]">{subtitle}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ProfileSelectorNav({ profiles, selectedProfileId }: { profiles: ProfileSelectorProfile[]; selectedProfileId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <ProfileSelector
      profiles={profiles}
      selectedProfileId={selectedProfileId}
      onChange={(profileId) => {
        const next = new URLSearchParams(searchParams.toString());
        next.set('profileId', profileId);
        const query = next.toString();
        router.push(query ? `${pathname}?${query}` : pathname);
      }}
    />
  );
}
