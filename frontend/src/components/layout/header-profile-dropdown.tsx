'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { formatProfileSubtitle, profileRelationshipLabels } from '@/lib/profiles';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId, selectProfiles, setActiveProfileId, setProfiles } from '@/store/slices/profileSlice';
import type { ProfileOption } from '@/types/layout';
import type { CareProfile } from '@/types/profiles';
import { ProfileAvatarPlaceholder } from '@/components/profiles/profile-avatar-placeholder';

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

export function HeaderProfileDropdown({ onSignOut }: { onSignOut?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const profiles = useAppSelector(selectProfiles);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { data, isLoading, isFetching } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const mappedProfiles = useMemo(() => mapProfilesToOptions(data), [data]);

  useEffect(() => {
    if (mappedProfiles.length === 0) {
      if (profiles.length > 0) {
        dispatch(setProfiles([]));
      }
      if (activeProfileId !== null) {
        dispatch(setActiveProfileId(null));
      }
      return;
    }

    if (!areProfilesEqual(profiles, mappedProfiles)) {
      dispatch(setProfiles(mappedProfiles));
    }

    const queryProfileId = searchParams.get('profileId');
    const nextSelection =
      mappedProfiles.find((profile) => profile.id === queryProfileId) ??
      mappedProfiles.find((profile) => profile.id === activeProfileId) ??
      mappedProfiles[0] ??
      null;

    if (nextSelection && nextSelection.id !== activeProfileId) {
      dispatch(setActiveProfileId(nextSelection.id));
    }
  }, [activeProfileId, dispatch, mappedProfiles, profiles, searchParams]);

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

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  if (!activeProfile && !showLoading) {
    return null;
  }

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1 sm:flex-none sm:w-[158px] lg:w-[158px]">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        disabled={!activeProfile || showLoading}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select active profile"
        title="Select active profile"
        className={clsx(
          'group relative flex h-12 w-full min-w-0 items-center justify-end gap-3 rounded-full border border-transparent bg-transparent py-1 pl-1 pr-7 text-sm font-semibold text-[#1A2E22] outline-none transition hover:bg-[#F8FAFC] focus:bg-[#F8FAFC] focus:ring-2 focus:ring-[#3B6B4E]/15 disabled:cursor-wait disabled:opacity-70',
          isOpen ? 'bg-[#F8FAFC]' : '',
        )}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EBF4EE] text-[#315C42] ring-1 ring-[#E8E0D8]">
          {activeProfile?.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={activeProfile.photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <ProfileAvatarPlaceholder className="h-5 w-5" />
          )}
        </span>
        <span className="block min-w-0 max-w-full truncate">{activeProfile?.label ?? 'Loading profiles...'}</span>
        <svg
          className={clsx(
            'absolute right-0 h-4 w-4 text-[#1A2E22] transition',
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
        <div className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-[240px] overflow-hidden rounded-b-xl rounded-t-none border border-[#E8E0D8] bg-white shadow-[0_18px_38px_rgba(26,46,34,0.14)]">
          <Link href={profileRoutes.list} onClick={() => setIsOpen(false)} className="flex h-16 items-center gap-4 px-6 text-sm font-normal text-[#1A2E22] transition hover:bg-[#F8FAFC]">
            <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 20c1.2-4 4-6 7-6s5.8 2 7 6" strokeLinecap="round" />
            </svg>
            <span>Profile</span>
          </Link>
          <Link href={authRoutes.settings} onClick={() => setIsOpen(false)} className="flex h-16 items-center gap-4 border-t border-[#E8E0D8] px-6 text-sm font-normal text-[#1A2E22] transition hover:bg-[#F8FAFC]">
            <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1A7 7 0 0 0 15 6l-.3-2.6h-4L10.4 6A7 7 0 0 0 9 7.1l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1A7 7 0 0 0 10.4 18l.3 2.6h4L15 18a7 7 0 0 0 1.5-1.1l2.4 1 2-3.4-2-1.5a7 7 0 0 0 .1-1Z" />
            </svg>
            <span>Settings</span>
          </Link>
          {onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              className="flex h-16 w-full items-center gap-4 border-t border-[#E8E0D8] bg-white px-6 text-left text-sm font-normal text-[#D91C1C] transition hover:bg-[#FFF5F5]"
            >
              <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M12 3v9" strokeLinecap="round" />
                <path d="M7.8 5.7a8 8 0 1 0 8.4 0" strokeLinecap="round" />
              </svg>
              <span>Logout</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
