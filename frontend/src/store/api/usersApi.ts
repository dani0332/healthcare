import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import { authSlice } from '@/store/slices/authSlice';
import type { AuthUser } from '@/types/auth';
import type { UserPreferences } from '@/types/user';

export type UpdateUserPreferencesInput = Partial<
  Pick<
    UserPreferences,
    | 'mode'
    | 'notificationSettings'
    | 'primaryConcern'
    | 'onboardingCompleted'
    | 'onboardingChecklistDismissed'
    | 'defaultProfileId'
  >
>;

export type AccountDeletionStatus = {
  isScheduled: boolean;
  deletionRequestedAt: string | null;
  deletionDueAt: string | null;
};

export const usersApi = createApi({
  reducerPath: 'usersApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['UserPreferences', 'Me'],
  endpoints: (builder) => ({
    getMe: builder.query<AuthUser, void>({
      query: () => ({
        url: '/users/me',
        method: 'GET',
      }),
      // Settings reads this in preference to the auth slice, so a stale entry here is what
      // made a saved name take a reload to appear.
      providesTags: [{ type: 'Me', id: 'SELF' }],
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authSlice.actions.setSession(data));
        } catch {
          // handled by caller
        }
      },
    }),
    updateMe: builder.mutation<AuthUser, { fullName?: string; timezone?: string }>({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authSlice.actions.setSession(data));
          // The slice alone was not enough: Settings prefers this cache over the slice, so
          // the saved name only appeared after a reload. Written straight in rather than
          // refetched, so it is on screen in the same tick as the success message.
          dispatch(usersApi.util.updateQueryData('getMe', undefined, () => data));
        } catch {
          // handled by caller
        }
      },
      invalidatesTags: [{ type: 'Me', id: 'SELF' }],
    }),
    getUserPreferences: builder.query<UserPreferences, void>({
      query: () => ({
        url: '/users/me/preferences',
        method: 'GET',
      }),
      providesTags: ['UserPreferences'],
    }),
    updateUserPreferences: builder.mutation<UserPreferences, UpdateUserPreferencesInput>({
      query: (body) => ({
        url: '/users/me/preferences',
        method: 'PATCH',
        data: body,
      }),
      invalidatesTags: ['UserPreferences'],
    }),
    acceptTerms: builder.mutation<{ id: string; termsVersion: string; acceptedAt: string }, { termsVersion?: string } | void>({
      query: (body) => ({
        url: '/users/me/accept-terms',
        method: 'POST',
        data: body ?? {},
      }),
    }),
    getAccountDeletionStatus: builder.query<AccountDeletionStatus, void>({
      query: () => ({ url: '/users/me/deletion', method: 'GET' }),
      providesTags: ['UserPreferences'],
    }),
    scheduleAccountDeletion: builder.mutation<AccountDeletionStatus, { reason?: string }>({
      query: (body) => ({ url: '/users/me/deletion', method: 'POST', data: body }),
      invalidatesTags: ['UserPreferences'],
    }),
    cancelAccountDeletion: builder.mutation<AccountDeletionStatus, void>({
      query: () => ({ url: '/users/me/deletion', method: 'DELETE' }),
      invalidatesTags: ['UserPreferences'],
    }),
    exportMyData: builder.mutation<Record<string, unknown>, void>({
      query: () => ({ url: '/users/me/export', method: 'GET' }),
    }),
  }),
});

export const {
  useAcceptTermsMutation,
  useCancelAccountDeletionMutation,
  useGetAccountDeletionStatusQuery,
  useExportMyDataMutation,
  useGetMeQuery,
  useGetUserPreferencesQuery,
  useScheduleAccountDeletionMutation,
  useUpdateMeMutation,
  useUpdateUserPreferencesMutation,
} = usersApi;
