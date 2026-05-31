import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfile, selectProfiles, setActiveProfileId, setProfiles } from '@/store/slices/profileSlice';
import type { ProfileOption } from '@/types/layout';

export function useProfileState() {
  const dispatch = useAppDispatch();
  const profiles = useAppSelector(selectProfiles);
  const activeProfile = useAppSelector(selectActiveProfile);

  return useMemo(
    () => ({
      profiles,
      activeProfile,
      setProfiles: (nextProfiles: ProfileOption[]) => dispatch(setProfiles(nextProfiles)),
      setActiveProfileId: (profileId: string | null) => dispatch(setActiveProfileId(profileId)),
    }),
    [activeProfile, dispatch, profiles],
  );
}
