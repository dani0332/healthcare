import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CaregiverGuideContentResponse,
  CaregiverGuideProgressResponse,
} from '@/types/caregiver-guide';

export const caregiverGuideApi = createApi({
  reducerPath: 'caregiverGuideApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['CaregiverGuide'],
  endpoints: (builder) => ({
    getCaregiverGuideContent: builder.query<CaregiverGuideContentResponse, void>({
      query: () => ({
        url: '/caregiver-guide/content',
        method: 'GET',
      }),
      providesTags: [{ type: 'CaregiverGuide', id: 'CONTENT' }],
    }),
    getCaregiverGuideProgress: builder.query<CaregiverGuideProgressResponse, void>({
      query: () => ({
        url: '/caregiver-guide/progress',
        method: 'GET',
      }),
      providesTags: [{ type: 'CaregiverGuide', id: 'PROGRESS' }],
    }),
    updateCaregiverGuideProgress: builder.mutation<CaregiverGuideProgressResponse, string[]>({
      query: (completedItems) => ({
        url: '/caregiver-guide/progress',
        method: 'PATCH',
        data: { completedItems },
      }),
      invalidatesTags: [{ type: 'CaregiverGuide', id: 'PROGRESS' }],
    }),
  }),
});

export const {
  useGetCaregiverGuideContentQuery,
  useGetCaregiverGuideProgressQuery,
  useUpdateCaregiverGuideProgressMutation,
} = caregiverGuideApi;
