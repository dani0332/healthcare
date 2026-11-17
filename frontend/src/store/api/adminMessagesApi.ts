import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';
import type {
  ChatMessage,
  Conversation,
  ConversationListItem,
  ConversationMessagesResponse,
  CreateGroupConversationInput,
  MessagingDirectoryEntry,
  ParticipantRefInput,
  StartDirectConversationInput,
} from '@/types/messaging';

/**
 * The admin console's messaging client.
 *
 * A separate slice from `messagesApi` rather than a shared one with a swapped base URL,
 * because the two carry different credentials: `adminBaseQuery` sends the admin token.
 * One slice holding both would cache an admin's conversation list under the same keys as a
 * caregiver's.
 */
export const adminMessagesApi = createApi({
  reducerPath: 'adminMessagesApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['AdminConversations', 'AdminMessages'],
  endpoints: (builder) => ({
    getAdminConversations: builder.query<{ conversations: ConversationListItem[] }, void>({
      query: () => ({ url: '/admin/messages', method: 'GET' }),
      providesTags: [{ type: 'AdminConversations', id: 'LIST' }],
    }),
    getAdminMessagingDirectory: builder.query<
      { entries: MessagingDirectoryEntry[] },
      { search?: string; audience?: string } | void
    >({
      query: (params) => ({ url: '/admin/messages/directory', method: 'GET', params: params ?? undefined }),
      providesTags: [{ type: 'AdminConversations', id: 'DIRECTORY' }],
    }),
    getAdminConversationMessages: builder.query<
      ConversationMessagesResponse,
      { conversationId: string; before?: string }
    >({
      query: ({ conversationId, before }) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}/messages`,
        method: 'GET',
        params: before ? { before } : undefined,
      }),
      providesTags: (_result, _error, arg) => [{ type: 'AdminMessages', id: arg.conversationId }],
    }),
    startAdminDirectConversation: builder.mutation<Conversation, StartDirectConversationInput>({
      query: (body) => ({ url: '/admin/messages/direct', method: 'POST', data: body }),
      invalidatesTags: [{ type: 'AdminConversations', id: 'LIST' }],
    }),
    createAdminGroupConversation: builder.mutation<Conversation, CreateGroupConversationInput>({
      query: (body) => ({ url: '/admin/messages/group', method: 'POST', data: body }),
      invalidatesTags: [{ type: 'AdminConversations', id: 'LIST' }],
    }),
    sendAdminMessage: builder.mutation<ChatMessage, { conversationId: string; body: string }>({
      query: ({ conversationId, body }) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}/messages`,
        method: 'POST',
        data: { body },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'AdminMessages', id: arg.conversationId },
        { type: 'AdminConversations', id: 'LIST' },
      ],
    }),
    deleteAdminMessage: builder.mutation<{ message: string }, { conversationId: string; messageId: string }>({
      query: ({ conversationId, messageId }) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'AdminMessages', id: arg.conversationId },
        { type: 'AdminConversations', id: 'LIST' },
      ],
    }),
    markAdminConversationRead: builder.mutation<{ lastReadAt: string }, string>({
      query: (conversationId) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}/read`,
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'AdminConversations', id: 'LIST' }],
    }),
    renameAdminConversation: builder.mutation<Conversation, { conversationId: string; title: string }>({
      query: ({ conversationId, title }) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}`,
        method: 'PATCH',
        data: { title },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'AdminConversations', id: 'LIST' },
        { type: 'AdminMessages', id: arg.conversationId },
      ],
    }),
    addAdminConversationParticipants: builder.mutation<
      Conversation,
      { conversationId: string; participants: ParticipantRefInput[] }
    >({
      query: ({ conversationId, participants }) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}/participants`,
        method: 'POST',
        data: { participants },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'AdminConversations', id: 'LIST' },
        { type: 'AdminMessages', id: arg.conversationId },
      ],
    }),
    removeAdminConversationParticipant: builder.mutation<
      { message: string },
      { conversationId: string; participantId: string }
    >({
      query: ({ conversationId, participantId }) => ({
        url: `/admin/messages/${encodeURIComponent(conversationId)}/participants/${encodeURIComponent(participantId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'AdminConversations', id: 'LIST' },
        { type: 'AdminMessages', id: arg.conversationId },
      ],
    }),
  }),
});

export const {
  useAddAdminConversationParticipantsMutation,
  useCreateAdminGroupConversationMutation,
  useDeleteAdminMessageMutation,
  useGetAdminConversationMessagesQuery,
  useGetAdminConversationsQuery,
  useGetAdminMessagingDirectoryQuery,
  useMarkAdminConversationReadMutation,
  useRemoveAdminConversationParticipantMutation,
  useRenameAdminConversationMutation,
  useSendAdminMessageMutation,
  useStartAdminDirectConversationMutation,
} = adminMessagesApi;
