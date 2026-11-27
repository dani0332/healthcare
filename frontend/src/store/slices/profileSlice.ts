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
   *
   * Only a deliberate choice sets this. An automatic pick must not: see
   * {@link profileSlice.caseReducers.setActiveProfileFallback}.
   */
  defaultApplied: boolean;
  /**
   * Whether the account's preferences have been read yet, whatever they turned out to say.
   *
   * The profile list arrives before the preferences do, so for the first moments after
   * sign-in the app genuinely does not know whether a default exists. Callers that would
   * otherwise persist an automatic pick -- stamping it into the URL, say -- wait on this.
   */
  defaultResolved: boolean;
};

const initialState: ProfileState = {
  profiles: [],
  activeProfileId: null,
  initialized: false,
  defaultProfileId: null,
  defaultApplied: false,
  defaultResolved: false,
};

export const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    setProfiles(state, action: PayloadAction<ProfileOption[]>) {
      state.profiles = action.payload;
      state.initialized = true;

      /*
        The default is applied by whichever of the two arrives last.

        `setProfiles` and `setDefaultProfileId` race, and either can be first. This used to
        apply the default only when no usable profile was selected yet, which left a hole:
        the dashboard picks a profile from its own query data, so a selection can exist
        before this list reaches the slice. `setDefaultProfileId` would then find
        `state.profiles` empty, record the default without applying it, and this reducer
        would skip its apply branch because something was already selected. The default was
        read correctly, stored correctly, and quietly ignored.

        So both sides now apply it, and `defaultApplied` keeps it to once. A deliberate
        switch sets that flag too, which is what stops this from dragging the user back.
      */
      const defaultIsWaiting =
        state.defaultProfileId !== null &&
        !state.defaultApplied &&
        action.payload.some((profile) => profile.id === state.defaultProfileId);

      if (defaultIsWaiting) {
        state.activeProfileId = state.defaultProfileId;
        state.defaultApplied = true;
        return;
      }

      const selectionStillExists =
        state.activeProfileId !== null && action.payload.some((profile) => profile.id === state.activeProfileId);

      // Something has to be on screen before the preferences land. This pick is not
      // deliberate, so it deliberately does not set `defaultApplied`.
      if (!selectionStillExists) {
        state.activeProfileId = action.payload[0]?.id ?? null;
      }
    },

    setDefaultProfileId(state, action: PayloadAction<string | null>) {
      state.defaultProfileId = action.payload;
      state.defaultResolved = true;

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

    /**
     * The app picked a profile on the user's behalf, rather than the user choosing one.
     *
     * Deliberately does **not** set `defaultApplied`. That flag means "a choice has been
     * made, stop overriding it", and an automatic pick has not earned it.
     *
     * This is what the "Mark as default" bug was, in two parts. First, the switcher would
     * pick `profiles[0]` to have something to render and dispatch it as a *deliberate*
     * switch, setting `defaultApplied`; the preferences then arrived with the real default
     * and the reducer refused to act, because as far as it could tell the user had already
     * chosen. Second -- and this is why the obvious fix was not enough -- these dispatches
     * come from three components' effects independently (the sidebar switcher, the header
     * dropdown, the dashboard), several of them within the first few milliseconds, each
     * carrying the id that its own render resolved. The preferences land around 70ms later.
     * Any of those effects firing after that point would write its stale id back over the
     * applied default, which made the whole thing intermittent: the default was read
     * correctly, stored correctly, applied correctly, and then quietly undone.
     *
     * Hence the guard below. Use this for every selection the user did not ask for: a first
     * render, a fallback when the open profile has gone, clearing the list. Use
     * {@link setActiveProfileId} only for a profile the user actually named -- a click, or
     * one spelled out in the URL.
     */
    setActiveProfileFallback(state, action: PayloadAction<string | null>) {
      const next = action.payload;

      // Clearing always goes through: when there are no profiles there is nothing to keep.
      if (next === null) {
        state.activeProfileId = null;
        return;
      }

      // Otherwise an automatic pick may not replace a decision already made -- by the
      // account's default or by the user -- unless what is open has gone from the list, in
      // which case falling back is the whole point.
      const selectionStillExists =
        state.activeProfileId !== null && state.profiles.some((profile) => profile.id === state.activeProfileId);
      if (state.defaultApplied && selectionStillExists) {
        return;
      }

      state.activeProfileId = next;
    },
    resetProfiles(state) {
      state.profiles = [];
      state.activeProfileId = null;
      state.initialized = false;
      state.defaultProfileId = null;
      state.defaultApplied = false;
      state.defaultResolved = false;
    },
  },
});

export const { resetProfiles, setActiveProfileFallback, setActiveProfileId, setDefaultProfileId, setProfiles } =
  profileSlice.actions;

export const selectProfiles = (state: { profile: ProfileState }) => state.profile.profiles;
export const selectActiveProfileId = (state: { profile: ProfileState }) => state.profile.activeProfileId;
export const selectActiveProfile = (state: { profile: ProfileState }) =>
  state.profile.profiles.find((profile) => profile.id === state.profile.activeProfileId) ?? null;
/** Whether the account's preferences have been read. */
export const selectDefaultResolved = (state: { profile: ProfileState }) => state.profile.defaultResolved;

/**
 * Whether the question "which profile should be open?" has been settled.
 *
 * True once the preferences have been read *and* the default has had its chance: either
 * there is no default, or it has been applied, or it names a profile this account can no
 * longer see. Only then is the open profile stable enough to write into the address bar.
 *
 * Reading the preferences is not enough on its own. The default is applied by whichever of
 * `setProfiles` and `setDefaultProfileId` runs last, so between them there is a moment when
 * the preferences are known and the selection is still the automatic one. Persisting the
 * selection in that moment is what made the automatic pick look deliberate ever after.
 */
export const selectProfileSelectionSettled = (state: { profile: ProfileState }) => {
  const { defaultResolved, defaultProfileId, defaultApplied, profiles } = state.profile;
  if (!defaultResolved) return false;
  if (!defaultProfileId || defaultApplied) return true;
  // A default pointing at a deleted profile, or one access was withdrawn for, will never be
  // applied. Waiting on it would mean never settling at all -- but only conclude that once
  // the list has actually arrived. An empty list means "not known yet", not "unreachable".
  return profiles.length > 0 && !profiles.some((profile) => profile.id === defaultProfileId);
};
