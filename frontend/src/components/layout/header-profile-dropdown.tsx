'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { formatProfileSubtitle, profileRelationshipLabels } from '@/lib/profiles';
import { profileRoutes } from '@/lib/routes';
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

export function HeaderProfileDropdown() {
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

  const handleSelect = (profileId: string) => {
    if (!profileId) return;

    dispatch(setActiveProfileId(profileId));
    setIsOpen(false);
    const next = new URLSearchParams(searchParams.toString());

    if (next.has('profileId')) {
      next.set('profileId', profileId);
      router.replace(`${pathname}?${next.toString()}`);
    }
  };

  const handleAddProfile = () => {
    setIsOpen(false);
    router.push(profileRoutes.create);
  };

  if (!activeProfile && !showLoading) {
    return null;
  }

  return (
    <div ref={containerRef} className="relative w-10 lg:w-[240px]">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        disabled={!activeProfile || showLoading}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select active profile"
        title="Select active profile"
        className={clsx(
          'group relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E0D8] bg-[#F3EEE8] text-[#4A7A5C] shadow-sm outline-none transition hover:border-[#7BAE8A]/60 hover:bg-[#EBF4EE] focus:border-[#7bae8a] focus:ring-4 focus:ring-[#7bae8a]/15 disabled:cursor-wait disabled:opacity-70 lg:h-auto lg:w-full lg:justify-center lg:border-[#e6ddd3] lg:bg-[#fbf8f4] lg:py-2.5 lg:pl-7 lg:pr-11 lg:text-sm lg:font-semibold lg:text-[#1a2e22] lg:hover:border-[#cfded4] lg:hover:bg-white',
          isOpen ? 'lg:border-[#7BAE8A] lg:bg-white' : '',
        )}
      >
        <svg className="h-5 w-5 lg:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
        <span className="hidden max-w-[160px] truncate lg:block">{activeProfile?.label ?? 'Loading profiles...'}</span>
        <svg
          className={clsx(
            'absolute right-5 hidden h-4 w-4 text-[#4A7A5C] transition group-hover:-translate-y-0.5 lg:block',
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
        <div className="absolute left-0 top-[calc(100%+1px)] z-50 w-[220px] overflow-hidden rounded-2xl border border-[#7BAE8A] bg-white shadow-[0_18px_38px_rgba(26,46,34,0.14)] lg:w-[240px]">
          <div role="listbox" aria-label="Select active care profile" className="max-h-72 overflow-y-auto">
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
                      selected ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'bg-white text-[#5C6D5F] hover:bg-[#F8F4EF] hover:text-[#1A2E22]',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EBF4EE] text-[#4A7A5C]">
                        {profile.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ProfileAvatarPlaceholder className="h-5 w-5" />
                        )}
                      </span>
                      <span className="min-w-0 truncate text-sm font-semibold">{profile.label}</span>
                    </span>
                    {selected ? (
                      <svg className="h-4 w-4 shrink-0 text-[#4A7A5C]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="m5 10 3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </button>
                );
              })
            ) : (
              <div className="rounded-xl bg-[#F8F4EF] px-3 py-3 text-sm text-[#5C6D5F]">Loading profiles...</div>
            )}
          </div>
          <button
            type="button"
            onClick={handleAddProfile}
            className="flex w-full items-center gap-3 border-t border-[#D7E5DA] bg-white px-4 py-3 text-left text-sm font-semibold text-[#4A7A5C] transition hover:bg-[#EBF4EE] hover:text-[#1A2E22]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EBF4EE] text-lg leading-none text-[#4A7A5C]" aria-hidden>
              +
            </span>
            <span>Add new profile</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
