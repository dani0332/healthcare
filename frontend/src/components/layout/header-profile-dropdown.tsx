'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { useAddProfileGate } from '@/components/profiles/add-profile-gate';
import { formatProfileSubtitle, profileRelationshipLabels } from '@/lib/profiles';
import { profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetUserPreferencesQuery } from '@/store/api/usersApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import {
  selectActiveProfileId,
  selectProfiles,
  setActiveProfileFallback,
  setActiveProfileId,
  setDefaultProfileId,
  setProfiles,
} from '@/store/slices/profileSlice';
import type { ProfileOption } from '@/types/layout';
import type { CareProfile } from '@/types/profiles';
import { ProfileAvatarPlaceholder } from '@/components/profiles/profile-avatar-placeholder';
import { useAccountRole } from '@/lib/use-account-role';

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

export function HeaderProfileDropdown({ onSignOut, placement = 'header' }: { onSignOut?: () => void; placement?: 'header' | 'sidebar' }) {
  const isSidebar = placement === 'sidebar';
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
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
  // The account's chosen default. The slice decides whether to act on it: it moves the view
  // only when the open profile was picked automatically, never after a deliberate switch.
  const { data: preferences } = useGetUserPreferencesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  useEffect(() => {
    if (preferences) dispatch(setDefaultProfileId(preferences.defaultProfileId ?? null));
  }, [dispatch, preferences]);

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

    const queryProfileId = searchParams.get('profileId');

    // Named by the user in the route or query string, versus picked by us. Only the former
    // may claim to be a deliberate switch -- see `setActiveProfileFallback`.
    const namedByUser =
      mappedProfiles.find((profile) => profile.id === routeSelectionId) ??
      mappedProfiles.find((profile) => profile.id === queryProfileId) ??
      null;
    const nextSelection =
      namedByUser ?? mappedProfiles.find((profile) => profile.id === activeProfileId) ?? mappedProfiles[0] ?? null;

    if (nextSelection && nextSelection.id !== activeProfileId) {
      dispatch(namedByUser ? setActiveProfileId(nextSelection.id) : setActiveProfileFallback(nextSelection.id));
    }
  }, [activeProfileId, dispatch, mappedProfiles, pathname, profiles, routeSelectionId, searchParams]);

  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null;
  const showLoading = isLoading || isFetching;

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleSelect = (profileId: string) => {
    if (!profileId) return;

    dispatch(setActiveProfileId(profileId));
    setIsOpen(false);

    if (/^\/profiles\/[^/]+$/.test(pathname)) {
      router.replace(profileRoutes.detail(profileId));
      return;
    }

    const next = new URLSearchParams(searchParams.toString());

    if (next.has('profileId')) {
      next.set('profileId', profileId);
      router.replace(`${pathname}?${next.toString()}`);
    }
  };

  const { blockIfAtLimit } = useAddProfileGate();
  const { isCaregiver } = useAccountRole();

  const handleAddProfile = () => {
    // Checked before navigating: the form would be filled in and then refused by the
    // server, which is a worse way to learn about the allowance.
    if (blockIfAtLimit()) {
      setIsOpen(false);
      return;
    }

    setIsOpen(false);
    router.push(profileRoutes.create);
  };

  if (!activeProfile && !showLoading) {
    return null;
  }

  return (
    <div ref={containerRef} className={isSidebar ? 'relative w-full' : 'relative min-w-0 flex-1 sm:flex-none sm:w-[190px] lg:w-[190px]'}>
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        disabled={!activeProfile || showLoading}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select active profile"
        title="Select active profile"
        className={clsx(
          'group relative flex h-12 w-full min-w-0 items-center justify-start gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-1 pl-2 pr-12 text-sm font-semibold text-[#1A2E22] outline-none transition hover:border-[#D7E5DA] hover:bg-white focus:border-[#E5E7EB] focus:bg-[#F8FAFC] focus:ring-0 focus:outline-none disabled:cursor-wait disabled:opacity-70',
          isOpen ? 'bg-[#F8FAFC]' : '',
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EBF4EE] text-sm text-[#315C42] ring-1 ring-[#DDE7E1]">
          {activeProfile?.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={activeProfile.photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-sm font-semibold text-[#315C42]">{activeProfile?.label?.charAt(0).toUpperCase()}</span>
          )}
        </span>
        <span className="block min-w-0 max-w-full truncate">{activeProfile?.label ?? 'Loading profiles...'}</span>
        <svg
          className={clsx(
            'absolute right-4 h-4 w-4 text-[#1A2E22] transition',
            isOpen ? 'rotate-180' : '',
          )}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen ? (
        <div className={clsx(
          'absolute top-[calc(100%+0.65rem)] z-50 w-[260px] overflow-hidden rounded-2xl border border-[#DDE7E1] bg-white shadow-[0_18px_38px_rgba(26,46,34,0.14)]',
          isSidebar ? 'left-0' : 'right-0',
        )}>
          <div role="listbox" aria-label="Select active care profile" className="welluna-card-scrollbar max-h-72 overflow-y-auto">
            {profiles.length > 0 ? (
              profiles.map((profile) => {
                const selected = profile.id === activeProfile?.id;

                return (
                  <button
                    key={profile.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(profile.id)}
                    className={clsx(
                      'flex w-full items-center justify-between gap-3 border-b border-[#D7E5DA] px-4 py-3 text-left transition last:border-b-0',
                      selected ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'bg-white text-[#5C6D5F] hover:bg-[#F7FBF8] hover:text-[#1A2E22]',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EBF4EE] text-[#315C42]">
                        {profile.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ProfileAvatarPlaceholder className="h-5 w-5" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-[#1A2E22]">{profile.label}</span>
                        <span className="block truncate text-xs font-normal text-[#5C6D5F]">{profile.description || profile.badge}</span>
                      </span>
                    </span>
                    {selected ? (
                      <svg className="h-4 w-4 shrink-0 text-[#315C42]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="m5 10 3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </button>
                );
              })
            ) : (
              <div className="rounded-xl bg-[#F7FBF8] px-3 py-3 text-sm text-[#5C6D5F]">Loading profiles...</div>
            )}
          </div>
          {/* Caregivers are on the account holder's plan and do not create care profiles. */}
          {isCaregiver ? null : (
            <button
              type="button"
              onClick={handleAddProfile}
              className="flex w-full items-center gap-3 border-t border-[#D7E5DA] bg-white px-4 py-3 text-left text-sm font-semibold text-[#315C42] transition hover:bg-[#EBF4EE] hover:text-[#1A2E22]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EBF4EE] text-lg leading-none text-[#315C42]" aria-hidden>
                +
              </span>
              <span>Add new profile</span>
            </button>
          )}
          {onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-3 border-t border-[#D7E5DA] bg-white px-4 py-3 text-left text-sm font-semibold text-[#A33D32] transition hover:bg-[#FDECEC]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FDECEC] text-[#A33D32]" aria-hidden>↪</span>
              <span>Sign out</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
