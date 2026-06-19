
import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CreateCheckoutSessionInput,
  CreateCheckoutSessionResponse,
  SubscriptionPlan,
  SubscriptionRecord,
  SubscriptionUpdateInput,
} from '@/types/subscription';

export const subscriptionApi = createApi({
  reducerPath: 'subscriptionApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Subscription'],
  endpoints: (builder) => ({
    getSubscriptionPlans: builder.query<SubscriptionPlan[], void>({
      query: () => ({
        url: '/subscriptions/plans',
        method: 'GET',
      }),
      providesTags: [{ type: 'Subscription', id: 'PLANS' }],
    }),
    getCurrentSubscription: builder.query<SubscriptionRecord, void>({
      query: () => ({
        url: '/subscriptions/me',
        method: 'GET',
      }),
      providesTags: [{ type: 'Subscription', id: 'CURRENT' }],
    }),
    updateSubscription: builder.mutation<SubscriptionRecord, SubscriptionUpdateInput>({
      query: (data) => ({
        url: '/subscriptions/me',
        method: 'PATCH',
        data,
      }),
      invalidatesTags: [{ type: 'Subscription', id: 'CURRENT' }],
    }),
    createCheckoutSession: builder.mutation<CreateCheckoutSessionResponse, CreateCheckoutSessionInput>({
      query: (data) => ({
        url: '/subscriptions/checkout-session',
        method: 'POST',
        data,
      }),
    }),
    cancelSubscription: builder.mutation<SubscriptionRecord, void>({
      query: () => ({
        url: '/subscriptions/me/cancel',
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Subscription', id: 'CURRENT' }],
    }),
  }),
});

export const {
  useCancelSubscriptionMutation,
  useCreateCheckoutSessionMutation,
  useGetCurrentSubscriptionQuery,
  useGetSubscriptionPlansQuery,
  useUpdateSubscriptionMutation,
} = subscriptionApi;
