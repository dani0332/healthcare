import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from '@/types/auth';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

export type AuthState = {
  user: AuthUser | null;
  status: AuthStatus;
  initialized: boolean;
};

const initialState: AuthState = {
  user: null,
  status: 'idle',
  initialized: false,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<AuthUser | null>) {
      state.user = action.payload;
      state.status = action.payload ? 'authenticated' : 'unauthenticated';
      state.initialized = true;
    },
    clearSession(state) {
      state.user = null;
      state.status = 'unauthenticated';
      state.initialized = true;
    },
    setLoading(state) {
      state.status = 'loading';
    },
    markInitialized(state) {
      state.initialized = true;
    },
  },
});

export const { clearSession, markInitialized, setLoading, setSession } = authSlice.actions;

export const selectAuthUser = (state: { auth: AuthState }) => state.auth.user;
export const selectAuthStatus = (state: { auth: AuthState }) => state.auth.status;
export const selectAuthInitialized = (state: { auth: AuthState }) => state.auth.initialized;
export const selectIsAuthenticated = (state: { auth: AuthState }) => Boolean(state.auth.user);
export const selectIsAdmin = (state: { auth: AuthState }) => Boolean(state.auth.user?.isAdmin);
