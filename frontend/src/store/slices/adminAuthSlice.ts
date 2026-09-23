import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AdminSession } from '@/types/admin-access';

export type AdminAuthState = {
  admin: AdminSession | null;
  initialized: boolean;
};

const initialState: AdminAuthState = {
  admin: null,
  initialized: false,
};

/**
 * Admin session state, kept entirely separate from `authSlice`. The two can both be
 * populated at once — an admin may also hold an end-user session in the same browser — and
 * neither should ever read the other's user.
 */
export const adminAuthSlice = createSlice({
  name: 'adminAuth',
  initialState,
  reducers: {
    setAdminSession(state, action: PayloadAction<AdminSession | null>) {
      state.admin = action.payload;
      state.initialized = true;
    },
    clearAdminSession(state) {
      state.admin = null;
      state.initialized = true;
    },
    markAdminInitialized(state) {
      state.initialized = true;
    },
  },
});

export const { clearAdminSession, markAdminInitialized, setAdminSession } = adminAuthSlice.actions;

type AdminAuthSlice = { adminAuth: AdminAuthState };

export const selectAdminSession = (state: AdminAuthSlice) => state.adminAuth.admin;
export const selectAdminInitialized = (state: AdminAuthSlice) => state.adminAuth.initialized;
export const selectIsAdminAuthenticated = (state: AdminAuthSlice) => Boolean(state.adminAuth.admin);

/**
 * Mirrors `AdminPermissionsGuard` on the client. This drives what the console *shows*;
 * the server decides what it *allows*. Never treat a passing check here as authorization.
 */
export const selectHasAdminPermission = (permission: string) => (state: AdminAuthSlice) =>
  Boolean(state.adminAuth.admin?.permissions.includes(permission));

export const selectHasAnyAdminPermission = (permissions: string[]) => (state: AdminAuthSlice) => {
  const granted = state.adminAuth.admin?.permissions ?? [];
  return permissions.some((permission) => granted.includes(permission));
};
