import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';
import type { FeatureFlagsResponse, PlatformSetting, PlatformSettingsResponse } from '@/types/platform-config';

export const platformConfigApi = createApi({
  reducerPath: 'platformConfigApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['PlatformSettings', 'FeatureFlags'],
  endpoints: (builder) => ({
    getPlatformSettings: builder.query<PlatformSettingsResponse, void>({
      query: () => ({ url: '/admin/config/settings', method: 'GET' }),
      providesTags: ['PlatformSettings'],
    }),
    updatePlatformSetting: builder.mutation<PlatformSetting, { key: string; value: unknown }>({
      query: ({ key, value }) => ({
        url: `/admin/config/settings/${encodeURIComponent(key)}`,
        method: 'PATCH',
        data: { value },
      }),
      invalidatesTags: ['PlatformSettings'],
    }),
    resetPlatformSetting: builder.mutation<PlatformSetting, string>({
      query: (key) => ({ url: `/admin/config/settings/${encodeURIComponent(key)}`, method: 'DELETE' }),
      invalidatesTags: ['PlatformSettings'],
    }),

    getFeatureFlags: builder.query<FeatureFlagsResponse, void>({
      query: () => ({ url: '/admin/config/feature-flags', method: 'GET' }),
      providesTags: ['FeatureFlags'],
    }),
    updateFeatureFlag: builder.mutation<FeatureFlagsResponse, { key: string; enabled: boolean }>({
      query: ({ key, enabled }) => ({
        url: `/admin/config/feature-flags/${encodeURIComponent(key)}`,
        method: 'PATCH',
        data: { enabled },
      }),
      invalidatesTags: ['FeatureFlags'],
    }),
    resetFeatureFlag: builder.mutation<FeatureFlagsResponse, string>({
      query: (key) => ({ url: `/admin/config/feature-flags/${encodeURIComponent(key)}`, method: 'DELETE' }),
      invalidatesTags: ['FeatureFlags'],
    }),
  }),
});

export const {
  useGetPlatformSettingsQuery,
  useUpdatePlatformSettingMutation,
  useResetPlatformSettingMutation,
  useGetFeatureFlagsQuery,
  useUpdateFeatureFlagMutation,
  useResetFeatureFlagMutation,
} = platformConfigApi;
