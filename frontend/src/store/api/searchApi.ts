
import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { SearchResponse } from '@/types/search';

export const searchApi = createApi({
  reducerPath: 'searchApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Search'],
  endpoints: (builder) => ({
    globalSearch: builder.query<SearchResponse, string>({
      query: (q) => ({
        url: '/search',
        method: 'GET',
        params: { q },
      }),
    }),
  }),
});

export const { useGlobalSearchQuery } = searchApi;
