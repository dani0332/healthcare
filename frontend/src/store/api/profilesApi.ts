import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CareProfile,
  CareProfileCreateInput,
  CareProfileUpdateInput,
  CareProfilePhotoResponse,
} from '@/types/profiles';

type ProfileDeleteResponse = {
  message?: string;
};

export const profilesApi = createApi({
  reducerPath: 'profilesApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Profiles'],
  endpoints: (builder) => ({
    getProfiles: builder.query<CareProfile[], void>({
      query: () => ({
        url: '/profiles',
        method: 'GET',
      }),
      providesTags: (result) =>
        result
          ? [
              { type: 'Profiles', id: 'LIST' },
              ...result.map((profile) => ({ type: 'Profiles' as const, id: profile.id })),
            ]
          : [{ type: 'Profiles', id: 'LIST' }],
    }),
    getProfile: builder.query<CareProfile, string>({
      query: (profileId) => ({
        url: `/profiles/${encodeURIComponent(profileId)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, profileId) => [{ type: 'Profiles', id: profileId }],
    }),
    createProfile: builder.mutation<CareProfile, CareProfileCreateInput>({
      query: (body) => ({
        url: '/profiles',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Profiles', id: 'LIST' }],
    }),
    updateProfile: builder.mutation<CareProfile, { profileId: string; data: CareProfileUpdateInput }>({
      query: ({ profileId, data }) => ({
        url: `/profiles/${encodeURIComponent(profileId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Profiles', id: 'LIST' },
        { type: 'Profiles', id: arg.profileId },
      ],
    }),
    deleteProfile: builder.mutation<ProfileDeleteResponse, string>({
      query: (profileId) => ({
        url: `/profiles/${encodeURIComponent(profileId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, profileId) => [
        { type: 'Profiles', id: 'LIST' },
        { type: 'Profiles', id: profileId },
      ],
    }),
    uploadProfilePhoto: builder.mutation<CareProfilePhotoResponse, { profileId: string; photo: File }>({
      query: ({ profileId, photo }) => {
        const formData = new FormData();
        formData.append('photo', photo);

        return {
          url: `/profiles/${encodeURIComponent(profileId)}/photo`,
          method: 'POST',
          data: formData,
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Profiles', id: 'LIST' },
        { type: 'Profiles', id: arg.profileId },
      ],
    }),
    deleteProfilePhoto: builder.mutation<CareProfilePhotoResponse, string>({
      query: (profileId) => ({
        url: `/profiles/${encodeURIComponent(profileId)}/photo`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, profileId) => [
        { type: 'Profiles', id: 'LIST' },
        { type: 'Profiles', id: profileId },
      ],
    }),
  }),
});

export const {
  useCreateProfileMutation,
  useDeleteProfileMutation,
  useDeleteProfilePhotoMutation,
  useGetProfileQuery,
  useGetProfilesQuery,
  useUpdateProfileMutation,
  useUploadProfilePhotoMutation,
} = profilesApi;
