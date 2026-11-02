import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';

export type SupportRequestInput = {
  name: string;
  email: string;
  topic?: string;
  message: string;
};

export const supportApi = createApi({
  reducerPath: 'supportApi',
  baseQuery: axiosBaseQuery(),
  endpoints: (builder) => ({
    sendSupportRequest: builder.mutation<{ message: string }, SupportRequestInput>({
      query: (body) => ({
        url: '/support/contact',
        method: 'POST',
        data: body,
      }),
    }),
  }),
});

export const { useSendSupportRequestMutation } = supportApi;
