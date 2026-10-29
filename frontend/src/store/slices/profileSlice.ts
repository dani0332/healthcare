import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ProfileOption } from '@/types/layout';

export type ProfileState = {
  profiles: ProfileOption[];
  activeProfileId: string | null;
  initialized: boolean;
  /** The account's chosen default, once preferences have loaded. Null means choose for me. */
  defaultProfileId: string | null;
  /**
   * Whether the default has already decided which profile is open this session.
   *
   * Preferences and the profile list arrive in whichever order the network returns them, and
   * once somebody has switched profile by hand the default must stop overriding them. One
   * flag covers both: it applies at most once, to the profile that was auto-selected.
   */
  defaultApplied: boolean;
};

const initialState: ProfileState = {
  profiles: [],
  activeProfileId: null,
  initialized: false,
  defaultProfileId: null,
  defaultApplied: false,
};

export const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    setProfiles(state, action: PayloadAction<ProfileOption[]>) {
      state.profiles = action.payload;
      state.initialized = true;
      if (!state.activeProfileId || !action.payload.some((profile) => profile.id === state.activeProfileId)) {
        const preferred =
          state.defaultProfileId && action.payload.some((profile) => profile.id === state.defaultProfileId)
            ? state.defaultProfileId
            : null;
        state.activeProfileId = preferred ?? action.payload[0]?.id ?? null;
        if (preferred) state.defaultApplied = true;
      }
    },

    setDefaultProfileId(state, action: PayloadAction<string | null>) {
      state.defaultProfileId = action.payload;

      // Only moves the view if the profile currently open was chosen for the user, never
      // after they have switched by hand.
      if (
        action.payload &&
        !state.defaultApplied &&
        state.profiles.some((profile) => profile.id === action.payload)
      ) {
        state.activeProfileId = action.payload;
        state.defaultApplied = true;
      }
    },
    setActiveProfileId(state, action: PayloadAction<string | null>) {
      state.activeProfileId = action.payload;
      // A deliberate switch outranks the default for the rest of the session.
      state.defaultApplied = true;
    },
    resetProfiles(state) {
      state.profiles = [];
      state.activeProfileId = null;
      state.initialized = false;
      state.defaultProfileId = null;
      state.defaultApplied = false;
    },
  },
});

export const { resetProfiles, setActiveProfileId, setDefaultProfileId, setProfiles } = profileSlice.actions;

export const selectProfiles = (state: { profile: ProfileState }) => state.profile.profiles;
export const selectActiveProfileId = (state: { profile: ProfileState }) => state.profile.activeProfileId;
export const selectActiveProfile = (state: { profile: ProfileState }) =>
  state.profile.profiles.find((profile) => profile.id === state.profile.activeProfileId) ?? null;
