import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { Vital, VitalCreateInput, VitalQuery, VitalTrendQuery, VitalTrendResponse, VitalUpdateInput, VitalsListResponse } from '@/types/vitals';

type VitalDeleteResponse = {
  message?: string;
};

function normalizeVitalsListResponse(response: Partial<VitalsListResponse> | undefined): VitalsListResponse {
  const items = response?.items ?? [];

  return {
    items,
    total: response?.total ?? items.length,
    page: response?.page ?? 1,
    limit: response?.limit ?? items.length,
    hasMore: response?.hasMore ?? false,
    summary: {
      flaggedCount: response?.summary?.flaggedCount ?? null,
    },
  };
}

function normalizeVitalTrendResponse(response: Partial<VitalTrendResponse> | undefined, query: VitalTrendQuery): VitalTrendResponse {
  const points = response?.points ?? [];

  return {
    type: response?.type ?? query.type,
    points,
    summary: {
      count: response?.summary?.count ?? points.length,
      trendDirection: response?.summary?.trendDirection ?? null,
      latestReading: response?.summary?.latestReading ?? points[0] ?? null,
    },
  };
}

export const vitalsApi = createApi({
  reducerPath: 'vitalsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Vitals'],
  endpoints: (builder) => ({
    getVitals: builder.query<VitalsListResponse, VitalQuery | void>({
      query: (query) => ({
        url: '/vitals',
        method: 'GET',
        params: query,
      }),
      transformResponse: (response: VitalsListResponse | undefined) => normalizeVitalsListResponse(response),
      providesTags: (result) =>
        result
          ? [
              { type: 'Vitals', id: 'LIST' },
              ...result.items.map((vital) => ({ type: 'Vitals' as const, id: vital.id })),
            ]
          : [{ type: 'Vitals', id: 'LIST' }],
    }),
    getVital: builder.query<Vital, string>({
      query: (vitalId) => ({
        url: `/vitals/${encodeURIComponent(vitalId)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, vitalId) => [{ type: 'Vitals', id: vitalId }],
    }),
    getVitalTrends: builder.query<VitalTrendResponse, VitalTrendQuery>({
      query: (query) => ({
        url: '/vitals/trends',
        method: 'GET',
        params: query,
      }),
      transformResponse: (response: VitalTrendResponse | undefined, _meta, query) => normalizeVitalTrendResponse(response, query),
      providesTags: (_result, _error, query) => [
        { type: 'Vitals', id: 'TREND-LIST' },
        { type: 'Vitals', id: `TREND-${query.profileId}-${query.type}` },
      ],
    }),
    createVital: builder.mutation<Vital, VitalCreateInput>({
      query: (body) => ({
        url: '/vitals',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Vitals', id: 'LIST' }, { type: 'Vitals', id: 'TREND-LIST' }],
    }),
    updateVital: builder.mutation<Vital, { vitalId: string; data: VitalUpdateInput }>({
      query: ({ vitalId, data }) => ({
        url: `/vitals/${encodeURIComponent(vitalId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Vitals', id: 'LIST' },
        { type: 'Vitals', id: 'TREND-LIST' },
        { type: 'Vitals', id: arg.vitalId },
      ],
    }),
    deleteVital: builder.mutation<VitalDeleteResponse, string>({
      query: (vitalId) => ({
        url: `/vitals/${encodeURIComponent(vitalId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, vitalId) => [
        { type: 'Vitals', id: 'LIST' },
        { type: 'Vitals', id: 'TREND-LIST' },
        { type: 'Vitals', id: vitalId },
      ],
    }),
  }),
});

export const {
  useCreateVitalMutation,
  useDeleteVitalMutation,
  useGetVitalQuery,
  useGetVitalsQuery,
  useGetVitalTrendsQuery,
  useUpdateVitalMutation,
} = vitalsApi;
