'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { AddProfileLink } from '@/components/profiles/add-profile-gate';
import { profileRoutes } from '@/lib/routes';
import { formatProfileSubtitle, profileRelationshipLabels } from '@/lib/profiles';
import { ProfileAvatarPlaceholder } from '@/components/profiles/profile-avatar-placeholder';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import {
  selectActiveProfileId,
  selectProfiles,
  setActiveProfileFallback,
  setActiveProfileId,
  setProfiles,
} from '@/store/slices/profileSlice';
import type { ProfileOption } from '@/types/layout';
import type { CareProfile } from '@/types/profiles';

function mapProfilesToOptions(profiles: CareProfile[] | undefined): ProfileOption[] {
  return (profiles ?? []).map((profile) => ({
    id: profile.id,
    label: profile.fullName,
    description: formatProfileSubtitle(profile),
    badge: profile.isSelf ? 'Self' : profileRelationshipLabels[profile.relationship] ?? profile.relationship,
    photoUrl: profile.photoUrl,
  }));
}

function areProfilesEqual(left: ProfileOption[], right: ProfileOption[]) {
  if (left.length !== right.length) return false;

  return left.every((profile, index) => {
    const next = right[index];
    return (
      Boolean(next) &&
      profile.id === next.id &&
      profile.label === next.label &&
      profile.description === next.description &&
      profile.badge === next.badge &&
      profile.photoUrl === next.photoUrl
    );
  });
}

export function ProfileSwitcher() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const profiles = useAppSelector(selectProfiles);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { data, isLoading, isFetching } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const mappedProfiles = useMemo(() => mapProfilesToOptions(data), [data]);
  const routeProfileId = /^\/profiles\/([^/]+)$/.exec(pathname)?.[1];
  const routeSelectionId = routeProfileId ? decodeURIComponent(routeProfileId) : null;

  useEffect(() => {
    if (mappedProfiles.length === 0) {
      if (profiles.length > 0) {
        dispatch(setProfiles([]));
      }
      if (activeProfileId !== null) {
        dispatch(setActiveProfileFallback(null));
      }
      return;
    }

    if (!areProfilesEqual(profiles, mappedProfiles)) {
      dispatch(setProfiles(mappedProfiles));
    }

    const nextProfileId = searchParams.get('profileId');

    // A profile named in the route or the query string is the user's own choice. Falling
    // back to whatever is open, or to the first in the list, is ours -- and must not be
    // dispatched as a deliberate switch, or it outranks the account's default profile.
    const namedByUser =
      mappedProfiles.find((profile) => profile.id === routeSelectionId) ??
      mappedProfiles.find((profile) => profile.id === nextProfileId) ??
      null;
    const nextSelection =
      namedByUser ?? mappedProfiles.find((profile) => profile.id === activeProfileId) ?? mappedProfiles[0] ?? null;

    if (nextSelection && (nextSelection.id !== activeProfileId || !activeProfileId)) {
      dispatch(namedByUser ? setActiveProfileId(nextSelection.id) : setActiveProfileFallback(nextSelection.id));
    }
  }, [activeProfileId, dispatch, mappedProfiles, pathname, profiles, routeSelectionId, searchParams]);

  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null;

  const handleSelect = (profileId: string) => {
    dispatch(setActiveProfileId(profileId));

    if (/^\/profiles\/[^/]+$/.test(pathname)) {
      router.replace(profileRoutes.detail(profileId));
      return;
    }

    const next = new URLSearchParams(searchParams.toString());
    next.set('profileId', profileId);
    router.replace(`${pathname}?${next.toString()}`);
  };

  return (
    <section className="group rounded-[1.65rem] border border-white/70 bg-white/90 p-4 shadow-[0_18px_42px_rgba(8,26,18,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_24px_52px_rgba(8,26,18,0.24)] focus-within:bg-white">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-bold uppercase leading-5 tracking-[0.22em] text-[#315C42]">Active profile</p>
        <AddProfileLink
          href={profileRoutes.create}
          className="rounded-full border border-dashed border-[#DDE7E1] bg-[#FBFDFC] px-3 py-1 text-[11px] font-semibold text-[#5c6d5f] transition hover:border-[#3B6B4E] hover:bg-[#EBF4EE] hover:text-[#315C42]"
        >
          New
        </AddProfileLink>
      </div>

      <label className="mt-3 block">
        <span className="sr-only">Select care profile</span>
        <select
          value={activeProfile?.id ?? ''}
          onChange={(event) => handleSelect(event.target.value)}
          className="w-full rounded-2xl border border-[#DDE7E1] bg-[#FBFDFC] px-4 py-3 text-sm font-semibold text-[#1a2e22] shadow-sm outline-none transition hover:border-[#cfded4] focus:border-[#3B6B4E] focus:ring-4 focus:ring-[#3B6B4E]/15"
        >
          {profiles.length > 0 ? (
            profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.label}
              </option>
            ))
          ) : (
            <option value="">No profiles yet</option>
          )}
        </select>
      </label>

      {activeProfile ? (
        <div className="mt-3 max-h-0 overflow-hidden opacity-0 transition-all duration-300 group-hover:max-h-44 group-hover:opacity-100 group-focus-within:max-h-44 group-focus-within:opacity-100">
          <div className="rounded-2xl border border-[#e7efe9] bg-[#f4f8f5] px-4 py-3 shadow-inner">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#ebf4ee] font-display text-sm font-semibold text-[#315C42] ring-8 ring-white/45">
                {activeProfile.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={activeProfile.photoUrl} alt={activeProfile.label} className="h-full w-full object-cover" />
                ) : (
                  <ProfileAvatarPlaceholder />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#1a2e22]">{activeProfile.label}</p>
                <p className="mt-1 text-xs leading-5 text-[#5c6d5f]">{activeProfile.description}</p>
                {activeProfile.badge ? (
                  <span className="mt-2 inline-flex rounded-full bg-[#ebf4ee] px-2.5 py-1 text-[11px] font-semibold text-[#315C42]">
                    {activeProfile.badge}
                  </span>
                ) : null}
              </div>
            </div>
            <Link
              href={profileRoutes.detail(activeProfile.id)}
              className="mt-3 inline-flex w-full justify-center rounded-full border border-[#3B6B4E]/25 bg-white/70 px-3 py-1.5 text-[11px] font-semibold text-[#315C42] transition hover:border-[#3B6B4E] hover:bg-[#EBF4EE]"
            >
              Open profile
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl border border-[#e7efe9] bg-[#f4f8f5] px-4 py-3">
          <p className="text-sm leading-6 text-[#5c6d5f]">
            {isLoading || isFetching
              ? 'Loading your care profiles...'
              : 'No care profiles yet. Create your first profile to start managing care.'}
          </p>
          <AddProfileLink
            href={profileRoutes.create}
            className="mt-3 inline-flex min-h-9 items-center justify-center rounded-lg bg-[#0B8738] px-4 text-xs font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
          >
            Create profile
          </AddProfileLink>
        </div>
      )}
    </section>
  );
}
