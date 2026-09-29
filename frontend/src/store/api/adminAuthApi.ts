import { createApi } from '@reduxjs/toolkit/query/react';
import { adminAuthSlice } from '@/store/slices/adminAuthSlice';
import { adminBaseQuery } from './admin-base-query';
import type { AdminAuthResponse } from '@/types/admin-access';

async function syncSession(
  queryFulfilled: Promise<{ data: AdminAuthResponse }>,
  dispatch: (action: unknown) => void,
) {
  try {
    const { data } = await queryFulfilled;
    if (data.admin) {
      dispatch(adminAuthSlice.actions.setAdminSession(data.admin));
    }
  } catch {
    // Errors surface through the mutation's own state; the caller renders them.
  }
}

export const adminAuthApi = createApi({
  reducerPath: 'adminAuthApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['AdminSession'],
  endpoints: (builder) => ({
    adminLogin: builder.mutation<AdminAuthResponse, { email: string; password: string }>({
      query: (data) => ({ url: '/admin/auth/login', method: 'POST', data }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await syncSession(queryFulfilled, dispatch);
      },
    }),
    adminVerifyLoginMfa: builder.mutation<AdminAuthResponse, { code: string }>({
      query: (data) => ({ url: '/admin/auth/login/mfa', method: 'POST', data }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await syncSession(queryFulfilled, dispatch);
      },
    }),
    adminBeginMfaEnrollment: builder.mutation<AdminAuthResponse, void>({
      query: () => ({ url: '/admin/auth/mfa/enroll', method: 'POST' }),
    }),
    adminConfirmMfaEnrollment: builder.mutation<AdminAuthResponse, { code: string }>({
      query: (data) => ({ url: '/admin/auth/mfa/confirm', method: 'POST', data }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await syncSession(queryFulfilled, dispatch);
      },
    }),
    adminMe: builder.query<AdminAuthResponse, void>({
      query: () => ({ url: '/admin/auth/me', method: 'GET' }),
      providesTags: ['AdminSession'],
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(adminAuthSlice.actions.setAdminSession(data.admin));
        } catch (error) {
          // This query re-runs whenever permissions may have changed, not only at startup, so
          // "it failed" no longer implies "there is no session". Only the server actually
          // rejecting the credentials clears it; a network blip or a 500 leaves the existing
          // session in place and simply marks hydration done, so a flaky connection cannot
          // eject an admin who is signed in and working.
          const status = (error as { error?: { status?: number } })?.error?.status;

          if (status === 401 || status === 403) {
            dispatch(adminAuthSlice.actions.clearAdminSession());
          } else {
            dispatch(adminAuthSlice.actions.markAdminInitialized());
          }
        }
      },
    }),
    adminChangePassword: builder.mutation<AdminAuthResponse, { currentPassword: string; newPassword: string }>({
      query: (data) => ({ url: '/admin/auth/change-password', method: 'POST', data }),
      invalidatesTags: ['AdminSession'],
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await syncSession(queryFulfilled, dispatch);
      },
    }),
    adminLogout: builder.mutation<AdminAuthResponse, void>({
      query: () => ({ url: '/admin/auth/logout', method: 'POST' }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          await queryFulfilled;
        } finally {
          // Clear locally even if the server call failed — the cookies are gone either way
          // once the browser is told to drop them, and a stale session in Redux would show
          // a console the user can no longer use.
          dispatch(adminAuthSlice.actions.clearAdminSession());
        }
      },
    }),
  }),
});

export const {
  useAdminLoginMutation,
  useAdminVerifyLoginMfaMutation,
  useAdminBeginMfaEnrollmentMutation,
  useAdminConfirmMfaEnrollmentMutation,
  useAdminMeQuery,
  useAdminChangePasswordMutation,
  useAdminLogoutMutation,
} = adminAuthApi;
