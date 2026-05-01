"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

type ProfileItem = {
  id: string;
  fullName: string;
  isSelf: boolean;
  relationship: string | null;
  dateOfBirth: string | null;
  photoUrl: string | null;
};

type Props = {
  profiles: ProfileItem[];
  activeProfileId: string;
  onSwitch: (profileId: string) => void;
};

function initialsFromName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return "?";
}

function avatarColorClassByIndex(index: number) {
  if (index === 0) return "bg-[#7BAE8A] text-white";
  if (index === 1) return "bg-[#7BA8CE] text-white";
  if (index === 2) return "bg-[#CE9E7B] text-white";
  return "bg-[#9B8EA8] text-white";
}

function relationshipLabel(profile: ProfileItem) {
  if (profile.isSelf) return "Self";
  const rel = (profile.relationship ?? "").trim();
  if (!rel) return "Care recipient";
  return rel.charAt(0).toUpperCase() + rel.slice(1);
}

function ageFromDateOfBirth(dateOfBirth: string | null) {
  if (!dateOfBirth?.trim()) return null;
  const dob = new Date(`${dateOfBirth}T12:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const years = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  const age = Math.round(years);
  return age >= 0 ? age : null;
}

export function ProfileSwitcherBar({ profiles, activeProfileId, onSwitch }: Props) {
  const router = useRouter();

  return (
    <div className="flex gap-2 bg-[#1A2E22] px-6 pb-4">
      {profiles.map((profile, index) => {
        const isActive = profile.id === activeProfileId;
        const age = ageFromDateOfBirth(profile.dateOfBirth);
        const subLabel = age != null ? `${relationshipLabel(profile)} · ${age} yrs` : relationshipLabel(profile);

        return (
          <div key={profile.id} className="relative flex min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSwitch(profile.id)}
              className={`relative flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2 text-left ${
                isActive
                  ? "bg-[rgba(123,174,138,0.16)] border-[rgba(123,174,138,0.32)]"
                  : "bg-[rgba(255,255,255,0.05)] border-[rgba(255,255,255,0.09)]"
              }`}
            >
              <div
                className={`h-[30px] w-[30px] shrink-0 overflow-hidden rounded-full ${avatarColorClassByIndex(index)}`}
              >
                {profile.photoUrl ? (
                  <>
                    <img
                      src={profile.photoUrl}
                      alt={profile.fullName}
                      className="w-full h-full object-cover rounded-full"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        e.currentTarget.nextElementSibling?.removeAttribute("style");
                      }}
                    />
                    <span
                      className="flex h-[30px] w-[30px] items-center justify-center text-[10px] font-semibold"
                      style={{ display: "none" }}
                    >
                      {initialsFromName(profile.fullName)}
                    </span>
                  </>
                ) : (
                  <div className="flex h-[30px] w-[30px] items-center justify-center text-[10px] font-semibold">
                    {initialsFromName(profile.fullName)}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-white">{profile.fullName}</p>
                <p className="truncate text-[9px] text-white/40">{subLabel}</p>
              </div>
              {isActive ? (
                <span className="absolute right-[8px] top-[7px] h-[5px] w-[5px] rounded-full bg-[#7BAE8A]" aria-hidden />
              ) : null}
            </button>
            <Link
              href={`/profile/${encodeURIComponent(profile.id)}/edit`}
              className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#E8E0D8] bg-white shadow-sm transition-colors hover:border-[#7BAE8A]"
              aria-label={`Edit ${profile.fullName}`}
              onClick={(e) => e.stopPropagation()}
            >
              <svg
                className="h-3 w-3 text-[#5C6D5F]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
            </Link>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => router.push("/onboarding/profile")}
        className="flex h-[46px] w-[46px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-dashed border-[rgba(255,255,255,0.13)] bg-[rgba(255,255,255,0.03)]"
        aria-label="Add profile"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" aria-hidden>
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
