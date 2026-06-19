
import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';

export type AiChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type AiChatRequest = {
  profileId: string;
  message: string;
  history: AiChatMessage[];
};

export type AiChatResponse = {
  response: string;
};

export const aiApi = createApi({
  reducerPath: 'aiApi',
  baseQuery: axiosBaseQuery(),
  endpoints: (builder) => ({
    sendAiMessage: builder.mutation<AiChatResponse, AiChatRequest>({
      query: (data) => ({
        url: '/ai/chat',
        method: 'POST',
        data,
      }),
    }),
  }),
});

export const { useSendAiMessageMutation } = aiApi;
