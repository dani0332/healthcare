
import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CreateCheckoutSessionInput,
  CreateCheckoutSessionResponse,
  SubscriptionPlan,
  PlanUsageResponse,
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
      // Usage is invalidated too: changing plan changes the limits the usage is measured
      // against, so a stale panel would show the old allowance.
      invalidatesTags: [
        { type: 'Subscription', id: 'CURRENT' },
        { type: 'Subscription', id: 'USAGE' },
      ],
    }),
    createCheckoutSession: builder.mutation<CreateCheckoutSessionResponse, CreateCheckoutSessionInput>({
      query: (data) => ({
        url: '/subscriptions/checkout-session',
        method: 'POST',
        data,
      }),
    }),
    getPlanUsage: builder.query<PlanUsageResponse, void>({
      query: () => ({
        url: '/entitlements/usage',
        method: 'GET',
      }),
      providesTags: [{ type: 'Subscription', id: 'USAGE' }],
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
  useGetPlanUsageQuery,
  useCreateCheckoutSessionMutation,
  useGetCurrentSubscriptionQuery,
  useGetSubscriptionPlansQuery,
  useUpdateSubscriptionMutation,
} = subscriptionApi;
