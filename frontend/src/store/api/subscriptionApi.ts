
import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  ChangePlanInput,
  DowngradePreview,
  ScheduleDowngradeInput,
  SubscriptionPlanKey,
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
    /**
     * Move an existing subscription onto another plan, in place.
     *
     * Invalidates usage as well as the subscription: the limits the usage panel measures
     * against have just changed.
     */
    /** What a smaller plan would do, across all three limits, before anybody agrees to it. */
    getDowngradePreview: builder.query<DowngradePreview, { plan: SubscriptionPlanKey }>({
      query: ({ plan }) => ({
        url: '/subscriptions/me/downgrade-preview',
        method: 'GET',
        params: { plan },
      }),
      // Deliberately not cached against the subscription tag: the counts come from care
      // profiles and circle members, which change while the dialog is open.
      keepUnusedDataFor: 0,
    }),
    /** Agree to the smaller plan, and say what stays active when it arrives. */
    scheduleDowngrade: builder.mutation<SubscriptionRecord, ScheduleDowngradeInput>({
      query: (data) => ({
        url: '/subscriptions/me/schedule-downgrade',
        method: 'POST',
        data,
      }),
      invalidatesTags: [
        { type: 'Subscription', id: 'CURRENT' },
        { type: 'Subscription', id: 'USAGE' },
      ],
    }),
    cancelPendingDowngrade: builder.mutation<SubscriptionRecord, void>({
      query: () => ({
        url: '/subscriptions/me/pending-downgrade',
        method: 'DELETE',
      }),
      invalidatesTags: [
        { type: 'Subscription', id: 'CURRENT' },
        { type: 'Subscription', id: 'USAGE' },
      ],
    }),
    changePlan: builder.mutation<SubscriptionRecord, ChangePlanInput>({
      query: (data) => ({
        url: '/subscriptions/me/change-plan',
        method: 'POST',
        data,
      }),
      invalidatesTags: [
        { type: 'Subscription', id: 'CURRENT' },
        { type: 'Subscription', id: 'USAGE' },
      ],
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
  useCancelPendingDowngradeMutation,
  useCancelSubscriptionMutation,
  useGetDowngradePreviewQuery,
  useScheduleDowngradeMutation,
  useChangePlanMutation,
  useGetPlanUsageQuery,
  useCreateCheckoutSessionMutation,
  useGetCurrentSubscriptionQuery,
  useGetSubscriptionPlansQuery,
  useUpdateSubscriptionMutation,
} = subscriptionApi;
