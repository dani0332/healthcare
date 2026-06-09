import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { PreventiveCareAlertQuery, PreventiveCareCreateInput, PreventiveCareItem, PreventiveCareUpdateInput } from '@/types/preventive-care';

type DeletePreventiveCareResponse = {
  message?: string;
};

export const preventiveCareApi = createApi({
  reducerPath: 'preventiveCareApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['PreventiveCare'],
  endpoints: (builder) => ({
    getPreventiveCare: builder.query<PreventiveCareItem[], string>({
      query: (profileId) => ({
        url: `/preventive-care/${encodeURIComponent(profileId)}`,
        method: 'GET',
      }),
      providesTags: (result) =>
        result
          ? [{ type: 'PreventiveCare', id: 'LIST' }, ...result.map((item) => ({ type: 'PreventiveCare' as const, id: item.id }))]
          : [{ type: 'PreventiveCare', id: 'LIST' }],
    }),
    getPreventiveCareAlerts: builder.query<PreventiveCareItem[], PreventiveCareAlertQuery>({
      query: ({ profileId, windowDays }) => ({
        url: `/preventive-care/${encodeURIComponent(profileId)}/alerts`,
        method: 'GET',
        params: windowDays ? { windowDays } : undefined,
      }),
      providesTags: [{ type: 'PreventiveCare', id: 'ALERTS' }],
    }),
    createPreventiveCare: builder.mutation<PreventiveCareItem, PreventiveCareCreateInput>({
      query: (body) => ({
        url: '/preventive-care',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [
        { type: 'PreventiveCare', id: 'LIST' },
        { type: 'PreventiveCare', id: 'ALERTS' },
      ],
    }),
    updatePreventiveCare: builder.mutation<PreventiveCareItem, { id: string; data: PreventiveCareUpdateInput }>({
      query: ({ id, data }) => ({
        url: `/preventive-care/${encodeURIComponent(id)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'PreventiveCare', id: 'LIST' },
        { type: 'PreventiveCare', id: 'ALERTS' },
        { type: 'PreventiveCare', id: arg.id },
      ],
    }),
    completePreventiveCare: builder.mutation<PreventiveCareItem, { id: string; completedDate: string }>({
      query: ({ id, completedDate }) => ({
        url: `/preventive-care/${encodeURIComponent(id)}/complete`,
        method: 'POST',
        data: { completedDate },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'PreventiveCare', id: 'LIST' },
        { type: 'PreventiveCare', id: 'ALERTS' },
        { type: 'PreventiveCare', id: arg.id },
      ],
    }),
    snoozePreventiveCare: builder.mutation<PreventiveCareItem, { id: string; snoozedUntil: string }>({
      query: ({ id, snoozedUntil }) => ({
        url: `/preventive-care/${encodeURIComponent(id)}/snooze`,
        method: 'POST',
        data: { snoozedUntil },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'PreventiveCare', id: 'LIST' },
        { type: 'PreventiveCare', id: 'ALERTS' },
        { type: 'PreventiveCare', id: arg.id },
      ],
    }),
    deletePreventiveCare: builder.mutation<DeletePreventiveCareResponse, string>({
      query: (id) => ({
        url: `/preventive-care/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'PreventiveCare', id: 'LIST' },
        { type: 'PreventiveCare', id: 'ALERTS' },
        { type: 'PreventiveCare', id },
      ],
    }),
  }),
});

export const {
  useCompletePreventiveCareMutation,
  useCreatePreventiveCareMutation,
  useDeletePreventiveCareMutation,
  useGetPreventiveCareAlertsQuery,
  useGetPreventiveCareQuery,
  useSnoozePreventiveCareMutation,
  useUpdatePreventiveCareMutation,
} = preventiveCareApi;
