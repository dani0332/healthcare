import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { Vital, VitalCreateInput, VitalQuery, VitalTrendQuery, VitalTrendResponse, VitalUpdateInput, VitalsListResponse } from '@/types/vitals';

type VitalDeleteResponse = {
  message?: string;
};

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
      providesTags: (_result, _error, query) => [{ type: 'Vitals', id: `TREND-${query.profileId}-${query.type}` }],
    }),
    createVital: builder.mutation<Vital, VitalCreateInput>({
      query: (body) => ({
        url: '/vitals',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Vitals', id: 'LIST' }],
    }),
    updateVital: builder.mutation<Vital, { vitalId: string; data: VitalUpdateInput }>({
      query: ({ vitalId, data }) => ({
        url: `/vitals/${encodeURIComponent(vitalId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Vitals', id: 'LIST' },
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
