import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ProfileOption } from '@/types/layout';

export type ProfileState = {
  profiles: ProfileOption[];
  activeProfileId: string | null;
  initialized: boolean;
};

const initialState: ProfileState = {
  profiles: [],
  activeProfileId: null,
  initialized: false,
};

export const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    setProfiles(state, action: PayloadAction<ProfileOption[]>) {
      state.profiles = action.payload;
      state.initialized = true;
      if (!state.activeProfileId || !action.payload.some((profile) => profile.id === state.activeProfileId)) {
        state.activeProfileId = action.payload[0]?.id ?? null;
      }
    },
    setActiveProfileId(state, action: PayloadAction<string | null>) {
      state.activeProfileId = action.payload;
    },
    resetProfiles(state) {
      state.profiles = [];
      state.activeProfileId = null;
      state.initialized = false;
    },
  },
});

export const { resetProfiles, setActiveProfileId, setProfiles } = profileSlice.actions;

export const selectProfiles = (state: { profile: ProfileState }) => state.profile.profiles;
export const selectActiveProfileId = (state: { profile: ProfileState }) => state.profile.activeProfileId;
export const selectActiveProfile = (state: { profile: ProfileState }) =>
  state.profile.profiles.find((profile) => profile.id === state.profile.activeProfileId) ?? null;
