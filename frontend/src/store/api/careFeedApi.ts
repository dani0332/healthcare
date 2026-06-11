import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CareFeedNote,
  CareFeedPendingWish,
  CareFeedResponse,
  CreateCareFeedNoteInput,
  PublicCarePageResponse,
  SubmitWellWishInput,
  SubmitWellWishResponse,
  UpdateCareFeedNoteInput,
  UpdateCareFeedSettingsInput,
} from '@/types/care-feed';

type WellWishModerationResponse = CareFeedPendingWish;

export const careFeedApi = createApi({
  reducerPath: 'careFeedApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['CareFeed', 'CareFeedPublic'],
  endpoints: (builder) => ({
    getCareFeed: builder.query<CareFeedResponse, string>({
      query: (profileId) => ({
        url: '/care-feed',
        method: 'GET',
        params: { profileId },
      }),
      providesTags: (result, _error, profileId) =>
        result
          ? [
              { type: 'CareFeed', id: `PROFILE:${profileId}` },
              ...result.notes.map((note) => ({ type: 'CareFeed' as const, id: note.id })),
            ]
          : [{ type: 'CareFeed', id: `PROFILE:${profileId}` }],
    }),
    createCareFeedNote: builder.mutation<CareFeedNote, CreateCareFeedNoteInput>({
      query: (body) => ({
        url: '/care-feed',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'CareFeed', id: `PROFILE:${arg.profileId}` }],
    }),
    updateCareFeedNote: builder.mutation<CareFeedNote, { noteId: string; profileId: string; data: UpdateCareFeedNoteInput }>({
      query: ({ noteId, data }) => ({
        url: `/care-feed/${encodeURIComponent(noteId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'CareFeed', id: `PROFILE:${arg.profileId}` },
        { type: 'CareFeed', id: arg.noteId },
      ],
    }),
    deleteCareFeedNote: builder.mutation<CareFeedNote, { noteId: string; profileId: string }>({
      query: ({ noteId }) => ({
        url: `/care-feed/${encodeURIComponent(noteId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'CareFeed', id: `PROFILE:${arg.profileId}` },
        { type: 'CareFeed', id: arg.noteId },
      ],
    }),
    togglePinnedCareFeedNote: builder.mutation<CareFeedNote, { noteId: string; profileId: string }>({
      query: ({ noteId }) => ({
        url: `/care-feed/${encodeURIComponent(noteId)}/pin`,
        method: 'PATCH',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'CareFeed', id: `PROFILE:${arg.profileId}` },
        { type: 'CareFeed', id: arg.noteId },
      ],
    }),
    updateCareFeedSettings: builder.mutation<{ wellWishesEnabled: boolean; publicSlug: string | null; shareUrl: string | null }, { profileId: string; data: UpdateCareFeedSettingsInput }>({
      query: ({ profileId, data }) => ({
        url: `/care-feed/settings/${encodeURIComponent(profileId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'CareFeed', id: `PROFILE:${arg.profileId}` }],
    }),
    moderateWellWish: builder.mutation<WellWishModerationResponse, { wishId: string; profileId: string; action: 'approved' | 'rejected' }>({
      query: ({ wishId, action }) => ({
        url: `/care-feed/well-wishes/${encodeURIComponent(wishId)}`,
        method: 'PATCH',
        data: { action },
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'CareFeed', id: `PROFILE:${arg.profileId}` }],
    }),
    getPublicCarePage: builder.query<PublicCarePageResponse, string>({
      query: (slug) => ({
        url: `/care-feed/public/page/${encodeURIComponent(slug)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, slug) => [{ type: 'CareFeedPublic', id: slug }],
    }),
    submitWellWish: builder.mutation<SubmitWellWishResponse, SubmitWellWishInput>({
      query: (body) => ({
        url: '/care-feed/public/well-wishes',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'CareFeedPublic', id: arg.profileId }],
    }),
  }),
});

export const {
  useCreateCareFeedNoteMutation,
  useDeleteCareFeedNoteMutation,
  useGetCareFeedQuery,
  useGetPublicCarePageQuery,
  useModerateWellWishMutation,
  useSubmitWellWishMutation,
  useTogglePinnedCareFeedNoteMutation,
  useUpdateCareFeedNoteMutation,
  useUpdateCareFeedSettingsMutation,
} = careFeedApi;
