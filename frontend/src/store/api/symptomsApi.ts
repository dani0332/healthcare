import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  SymptomEntry,
  SymptomPhotoUrlResponse,
  SymptomsCreateInput,
  SymptomsListQuery,
} from '@/types/symptoms';

type DeleteSymptomResponse = {
  message: string;
};

export const symptomsApi = createApi({
  reducerPath: 'symptomsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Symptoms'],
  endpoints: (builder) => ({
    getSymptoms: builder.query<SymptomEntry[], SymptomsListQuery>({
      query: (query) => ({
        url: '/symptoms',
        method: 'GET',
        params: query,
      }),
      providesTags: (result, _error, arg) =>
        result
          ? [
              { type: 'Symptoms', id: `LIST-${arg.profileId ?? 'all'}` },
              ...result.map((entry) => ({ type: 'Symptoms' as const, id: entry.id })),
            ]
          : [{ type: 'Symptoms', id: `LIST-${arg.profileId ?? 'all'}` }],
    }),
    getSymptomById: builder.query<SymptomEntry, string>({
      query: (id) => ({
        url: `/symptoms/${encodeURIComponent(id)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Symptoms', id }],
    }),
    createSymptom: builder.mutation<SymptomEntry, SymptomsCreateInput>({
      query: (body) => ({
        url: '/symptoms',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'Symptoms', id: `LIST-${arg.profileId}` }],
    }),
    updateSymptom: builder.mutation<SymptomEntry, { symptomId: string; profileId: string; data: Partial<SymptomsCreateInput> }>({
      query: ({ symptomId, data }) => ({
        url: `/symptoms/${encodeURIComponent(symptomId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Symptoms', id: `LIST-${arg.profileId}` },
        { type: 'Symptoms', id: arg.symptomId },
      ],
    }),
    uploadSymptomPhoto: builder.mutation<SymptomEntry, { symptomId: string; profileId: string; file: File }>({
      query: ({ symptomId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/symptoms/${encodeURIComponent(symptomId)}/photos`,
          method: 'POST',
          data: formData,
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Symptoms', id: `LIST-${arg.profileId}` },
        { type: 'Symptoms', id: arg.symptomId },
      ],
    }),
    getSymptomPhotoUrl: builder.query<SymptomPhotoUrlResponse, string>({
      query: (symptomId) => ({
        url: `/symptoms/${encodeURIComponent(symptomId)}/photo-url`,
        method: 'GET',
      }),
    }),
    deleteSymptom: builder.mutation<DeleteSymptomResponse, { symptomId: string; profileId: string }>({
      query: ({ symptomId }) => ({
        url: `/symptoms/${encodeURIComponent(symptomId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Symptoms', id: `LIST-${arg.profileId}` },
        { type: 'Symptoms', id: arg.symptomId },
      ],
    }),
    deleteSymptomPhoto: builder.mutation<SymptomEntry, { symptomId: string; profileId: string; photoId?: string }>({
      query: ({ symptomId, photoId }) => ({
        url: `/symptoms/${encodeURIComponent(symptomId)}/photos/${encodeURIComponent(photoId ?? 'current')}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Symptoms', id: `LIST-${arg.profileId}` },
        { type: 'Symptoms', id: arg.symptomId },
      ],
    }),
  }),
});

export const {
  useCreateSymptomMutation,
  useDeleteSymptomMutation,
  useDeleteSymptomPhotoMutation,
  useGetSymptomByIdQuery,
  useGetSymptomPhotoUrlQuery,
  useGetSymptomsQuery,
  useLazyGetSymptomPhotoUrlQuery,
  useUpdateSymptomMutation,
  useUploadSymptomPhotoMutation,
} = symptomsApi;
