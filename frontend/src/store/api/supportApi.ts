import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';

export type SupportRequestInput = {
  name: string;
  email: string;
  topic?: string;
  message: string;
  /** Required by the public route; ignored by the signed-in one. */
  turnstileToken?: string;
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
    /**
     * The marketing site's contact form, which has no session behind it.
     *
     * Separate from the signed-in route because the server guards the two differently: this
     * one demands a Turnstile token and verifies it before the handler runs.
     */
    sendPublicSupportRequest: builder.mutation<{ message: string }, SupportRequestInput>({
      query: (body) => ({
        url: '/support/public-contact',
        method: 'POST',
        data: body,
      }),
    }),
  }),
});

export const { useSendPublicSupportRequestMutation, useSendSupportRequestMutation } = supportApi;
