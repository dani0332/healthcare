import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  AcceptCircleInviteInput,
  AcceptCircleInviteResponse,
  CircleInvitePreview,
  CircleMember,
  InviteCircleMemberInput,
  UpdateCircleMemberInput,
} from '@/types/circle';

type CircleDeleteResponse = {
  message?: string;
};

export const circleApi = createApi({
  reducerPath: 'circleApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Circle'],
  endpoints: (builder) => ({
    getCircleMembers: builder.query<CircleMember[], string>({
      query: (profileId) => ({
        url: `/circle/${encodeURIComponent(profileId)}/members`,
        method: 'GET',
      }),
      providesTags: (result, _error, profileId) =>
        result
          ? [
              { type: 'Circle', id: `LIST:${profileId}` },
              ...result.map((member) => ({ type: 'Circle' as const, id: member.id })),
            ]
          : [{ type: 'Circle', id: `LIST:${profileId}` }],
    }),
    inviteCircleMember: builder.mutation<CircleMember, InviteCircleMemberInput>({
      query: (body) => ({
        url: '/circle/invite',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: (_result, _error, arg) => {
        const profileIds = Array.from(new Set(arg.profileIds?.length ? arg.profileIds : [arg.profileId]));
        return profileIds.map((profileId) => ({ type: 'Circle' as const, id: `LIST:${profileId}` }));
      },
    }),
    updateCircleMember: builder.mutation<CircleMember, { memberId: string; data: UpdateCircleMemberInput; profileId: string }>({
      query: ({ memberId, data }) => ({
        url: `/circle/members/${encodeURIComponent(memberId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Circle', id: `LIST:${arg.profileId}` },
        { type: 'Circle', id: arg.memberId },
      ],
    }),
    deleteCircleMember: builder.mutation<CircleDeleteResponse, { memberId: string; profileId: string }>({
      query: ({ memberId }) => ({
        url: `/circle/members/${encodeURIComponent(memberId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Circle', id: `LIST:${arg.profileId}` },
        { type: 'Circle', id: arg.memberId },
      ],
    }),
    resendCircleInvite: builder.mutation<CircleMember, { memberId: string; profileId: string }>({
      query: ({ memberId }) => ({
        url: `/circle/members/${encodeURIComponent(memberId)}/resend-invite`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Circle', id: `LIST:${arg.profileId}` },
        { type: 'Circle', id: arg.memberId },
      ],
    }),
    acceptCircleInvite: builder.mutation<AcceptCircleInviteResponse, AcceptCircleInviteInput>({
      query: (body) => ({
        url: '/circle/accept-invite',
        method: 'POST',
        data: body,
      }),
    }),
    getCircleInvitePreview: builder.query<CircleInvitePreview, string>({
      query: (token) => ({
        url: `/circle/invites/${encodeURIComponent(token)}`,
        method: 'GET',
      }),
    }),
  }),
});

export const {
  useAcceptCircleInviteMutation,
  useDeleteCircleMemberMutation,
  useGetCircleInvitePreviewQuery,
  useGetCircleMembersQuery,
  useInviteCircleMemberMutation,
  useResendCircleInviteMutation,
  useUpdateCircleMemberMutation,
} = circleApi;
