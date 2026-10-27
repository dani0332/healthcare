import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CreateProfileRoleInput,
  ProfileAccessResponse,
  ProfileRolesResponse,
  SaveProfileRoleInput,
} from '@/types/profile-roles';

export const profileRolesApi = createApi({
  reducerPath: 'profileRolesApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['ProfileRoles', 'ProfileAccess'],
  endpoints: (builder) => ({
    getProfileRoles: builder.query<ProfileRolesResponse, string>({
      query: (profileId) => ({ url: `/profiles/${encodeURIComponent(profileId)}/roles`, method: 'GET' }),
      providesTags: (_result, _error, profileId) => [{ type: 'ProfileRoles', id: profileId }],
    }),
    /** What the signed-in user may do on this profile. Drives which controls are shown. */
    getMyProfileAccess: builder.query<ProfileAccessResponse, string>({
      query: (profileId) => ({ url: `/profiles/${encodeURIComponent(profileId)}/roles/me`, method: 'GET' }),
      providesTags: (_result, _error, profileId) => [{ type: 'ProfileAccess', id: profileId }],
    }),
    createProfileRole: builder.mutation<unknown, CreateProfileRoleInput>({
      query: ({ profileId, ...body }) => ({
        url: `/profiles/${encodeURIComponent(profileId)}/roles`,
        method: 'POST',
        data: body,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'ProfileRoles', id: arg.profileId },
        { type: 'ProfileAccess', id: arg.profileId },
      ],
    }),
    saveProfileRole: builder.mutation<unknown, SaveProfileRoleInput>({
      query: ({ profileId, slug, ...body }) => ({
        url: `/profiles/${encodeURIComponent(profileId)}/roles/${encodeURIComponent(slug)}`,
        method: 'PUT',
        data: body,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'ProfileRoles', id: arg.profileId },
        { type: 'ProfileAccess', id: arg.profileId },
      ],
    }),
    /** Deletes a custom role, or resets a built-in one to its defaults. */
    deleteProfileRole: builder.mutation<{ message: string; membersAffected: number }, { profileId: string; slug: string }>({
      query: ({ profileId, slug }) => ({
        url: `/profiles/${encodeURIComponent(profileId)}/roles/${encodeURIComponent(slug)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'ProfileRoles', id: arg.profileId },
        { type: 'ProfileAccess', id: arg.profileId },
      ],
    }),
  }),
});

export const {
  useCreateProfileRoleMutation,
  useDeleteProfileRoleMutation,
  useGetMyProfileAccessQuery,
  useGetProfileRolesQuery,
  useSaveProfileRoleMutation,
} = profileRolesApi;
