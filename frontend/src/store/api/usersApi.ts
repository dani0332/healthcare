import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import { authSlice } from '@/store/slices/authSlice';
import type { AuthUser } from '@/types/auth';
import type { UserPreferences } from '@/types/user';

export type UpdateUserPreferencesInput = Partial<
  Pick<
    UserPreferences,
    'mode' | 'notificationSettings' | 'primaryConcern' | 'onboardingCompleted' | 'onboardingChecklistDismissed'
  >
>;

export const usersApi = createApi({
  reducerPath: 'usersApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['UserPreferences'],
  endpoints: (builder) => ({
    getMe: builder.query<AuthUser, void>({
      query: () => ({
        url: '/users/me',
        method: 'GET',
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authSlice.actions.setSession(data));
        } catch {
          // handled by caller
        }
      },
    }),
    updateMe: builder.mutation<AuthUser, { fullName?: string }>({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authSlice.actions.setSession(data));
        } catch {
          // handled by caller
        }
      },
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
  }),
});

export const { useGetMeQuery, useGetUserPreferencesQuery, useUpdateMeMutation, useUpdateUserPreferencesMutation } = usersApi;
