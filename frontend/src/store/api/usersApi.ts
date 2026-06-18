import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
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

export const { useGetUserPreferencesQuery, useUpdateUserPreferencesMutation } = usersApi;
