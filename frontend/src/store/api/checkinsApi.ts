import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { Checkin, CheckinQuery, CheckinUpsertInput } from '@/types/checkins';

export const checkinsApi = createApi({
  reducerPath: 'checkinsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Checkins'],
  endpoints: (builder) => ({
    getCheckins: builder.query<Checkin[], CheckinQuery | void>({
      query: (query) => ({
        url: '/checkins',
        method: 'GET',
        params: query,
      }),
      providesTags: (result) =>
        result
          ? [{ type: 'Checkins', id: 'LIST' }, ...result.map((checkin) => ({ type: 'Checkins' as const, id: checkin.id }))]
          : [{ type: 'Checkins', id: 'LIST' }],
    }),
    upsertCheckin: builder.mutation<Checkin, CheckinUpsertInput>({
      query: (body) => ({
        url: '/checkins',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Checkins', id: 'LIST' }],
    }),
  }),
});

export const { useGetCheckinsQuery, useUpsertCheckinMutation } = checkinsApi;
