import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';

type ReadKeysResponse = { keys: string[] };

export const notificationsApi = createApi({
  reducerPath: 'notificationsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['NotificationReads'],
  endpoints: (builder) => ({
    getNotificationReads: builder.query<ReadKeysResponse, { profileId?: string } | void>({
      query: (params) => ({
        url: '/notifications/reads',
        method: 'GET',
        params: params ?? undefined,
      }),
      providesTags: [{ type: 'NotificationReads', id: 'LIST' }],
    }),
    markNotificationsRead: builder.mutation<ReadKeysResponse, { keys: string[]; profileId?: string }>({
      query: (body) => ({
        url: '/notifications/reads',
        method: 'POST',
        data: body,
      }),
      /**
       * Applied locally before the request resolves.
       *
       * The badge is meant to drop the moment a notice is opened — waiting for a round trip
       * is what made it look like clicking did nothing. Rolled back if the write fails, so
       * the count cannot quietly disagree with what is stored.
       */
      async onQueryStarted({ keys, profileId }, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          notificationsApi.util.updateQueryData(
            'getNotificationReads',
            profileId ? { profileId } : undefined,
            (draft) => {
              draft.keys = Array.from(new Set([...draft.keys, ...keys]));
            },
          ),
        );

        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: [{ type: 'NotificationReads', id: 'LIST' }],
    }),
  }),
});

export const { useGetNotificationReadsQuery, useMarkNotificationsReadMutation } = notificationsApi;
