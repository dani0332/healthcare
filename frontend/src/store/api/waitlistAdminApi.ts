import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';
import type { WaitlistEntry, WaitlistListQuery, WaitlistListResponse, WaitlistStats } from '@/types/waitlist-admin';

export const waitlistAdminApi = createApi({
  reducerPath: 'waitlistAdminApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['Waitlist'],
  endpoints: (builder) => ({
    getWaitlist: builder.query<WaitlistListResponse, WaitlistListQuery | void>({
      query: (params) => ({ url: '/admin/waitlist', method: 'GET', params: params ?? undefined }),
      providesTags: ['Waitlist'],
    }),
    getWaitlistStats: builder.query<WaitlistStats, void>({
      query: () => ({ url: '/admin/waitlist/stats', method: 'GET' }),
      providesTags: ['Waitlist'],
    }),
    updateWaitlistEntry: builder.mutation<WaitlistEntry, { id: string; status?: string; notes?: string }>({
      query: ({ id, ...data }) => ({ url: `/admin/waitlist/${encodeURIComponent(id)}`, method: 'PATCH', data }),
      // Invalidating refetches the list *and* the counts in one round trip, because the list
      // response carries `stats` — moving someone to "Invited" has to move both numbers.
      invalidatesTags: ['Waitlist'],
    }),
    deleteWaitlistEntry: builder.mutation<{ deleted: boolean }, string>({
      query: (id) => ({ url: `/admin/waitlist/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Waitlist'],
    }),
  }),
});

export const {
  useGetWaitlistQuery,
  useGetWaitlistStatsQuery,
  useUpdateWaitlistEntryMutation,
  useDeleteWaitlistEntryMutation,
} = waitlistAdminApi;
