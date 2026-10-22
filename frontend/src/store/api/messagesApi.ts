import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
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

type ConversationListResponse = { conversations: ConversationListItem[] };
type DirectoryResponse = { entries: MessagingDirectoryEntry[] };

export const messagesApi = createApi({
  reducerPath: 'messagesApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Conversations', 'Messages', 'Unread'],
  endpoints: (builder) => ({
    getConversations: builder.query<ConversationListResponse, void>({
      query: () => ({ url: '/messages', method: 'GET' }),
      providesTags: [{ type: 'Conversations', id: 'LIST' }],
    }),
    getMessagingDirectory: builder.query<DirectoryResponse, { search?: string; audience?: string } | void>({
      query: (params) => ({ url: '/messages/directory', method: 'GET', params: params ?? undefined }),
      providesTags: [{ type: 'Conversations', id: 'DIRECTORY' }],
    }),
    getUnreadMessageCount: builder.query<{ count: number }, void>({
      query: () => ({ url: '/messages/unread-count', method: 'GET' }),
      providesTags: [{ type: 'Unread', id: 'TOTAL' }],
    }),
    getConversationMessages: builder.query<ConversationMessagesResponse, { conversationId: string; before?: string }>({
      query: ({ conversationId, before }) => ({
        url: `/messages/${encodeURIComponent(conversationId)}/messages`,
        method: 'GET',
        params: before ? { before } : undefined,
      }),
      providesTags: (_result, _error, arg) => [{ type: 'Messages', id: arg.conversationId }],
    }),
    startDirectConversation: builder.mutation<Conversation, StartDirectConversationInput>({
      query: (body) => ({ url: '/messages/direct', method: 'POST', data: body }),
      invalidatesTags: [
        { type: 'Conversations', id: 'LIST' },
        { type: 'Unread', id: 'TOTAL' },
      ],
    }),
    createGroupConversation: builder.mutation<Conversation, CreateGroupConversationInput>({
      query: (body) => ({ url: '/messages/group', method: 'POST', data: body }),
      invalidatesTags: [{ type: 'Conversations', id: 'LIST' }],
    }),
    sendMessage: builder.mutation<ChatMessage, { conversationId: string; body: string }>({
      query: ({ conversationId, body }) => ({
        url: `/messages/${encodeURIComponent(conversationId)}/messages`,
        method: 'POST',
        data: { body },
      }),
      // The transcript and the conversation list both change on a send: the thread gains a
      // message and the list's preview and ordering move with it.
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Messages', id: arg.conversationId },
        { type: 'Conversations', id: 'LIST' },
      ],
    }),
    markConversationRead: builder.mutation<{ lastReadAt: string }, string>({
      query: (conversationId) => ({ url: `/messages/${encodeURIComponent(conversationId)}/read`, method: 'POST' }),
      invalidatesTags: [
        { type: 'Conversations', id: 'LIST' },
        { type: 'Unread', id: 'TOTAL' },
      ],
    }),
    renameConversation: builder.mutation<Conversation, { conversationId: string; title: string }>({
      query: ({ conversationId, title }) => ({
        url: `/messages/${encodeURIComponent(conversationId)}`,
        method: 'PATCH',
        data: { title },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Conversations', id: 'LIST' },
        { type: 'Messages', id: arg.conversationId },
      ],
    }),
    addConversationParticipants: builder.mutation<
      Conversation,
      { conversationId: string; participants: ParticipantRefInput[] }
    >({
      query: ({ conversationId, participants }) => ({
        url: `/messages/${encodeURIComponent(conversationId)}/participants`,
        method: 'POST',
        data: { participants },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Conversations', id: 'LIST' },
        { type: 'Messages', id: arg.conversationId },
      ],
    }),
    removeConversationParticipant: builder.mutation<
      { message: string },
      { conversationId: string; participantId: string }
    >({
      query: ({ conversationId, participantId }) => ({
        url: `/messages/${encodeURIComponent(conversationId)}/participants/${encodeURIComponent(participantId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Conversations', id: 'LIST' },
        { type: 'Messages', id: arg.conversationId },
      ],
    }),
    deleteMessage: builder.mutation<{ message: string }, { conversationId: string; messageId: string }>({
      query: ({ conversationId, messageId }) => ({
        url: `/messages/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Messages', id: arg.conversationId },
        { type: 'Conversations', id: 'LIST' },
      ],
    }),
  }),
});

export const {
  useAddConversationParticipantsMutation,
  useCreateGroupConversationMutation,
  useDeleteMessageMutation,
  useGetConversationMessagesQuery,
  useGetConversationsQuery,
  useGetMessagingDirectoryQuery,
  useGetUnreadMessageCountQuery,
  useMarkConversationReadMutation,
  useRemoveConversationParticipantMutation,
  useRenameConversationMutation,
  useSendMessageMutation,
  useStartDirectConversationMutation,
} = messagesApi;
