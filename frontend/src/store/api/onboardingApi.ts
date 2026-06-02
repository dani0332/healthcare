import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CompleteOnboardingInput,
  CompleteOnboardingResponse,
  OnboardingStateResponse,
  UpdateOnboardingStateInput,
} from '@/types/onboarding';

export const onboardingApi = createApi({
  reducerPath: 'onboardingApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Onboarding'],
  endpoints: (builder) => ({
    getOnboardingState: builder.query<OnboardingStateResponse, void>({
      query: () => ({
        url: '/onboarding/state',
        method: 'GET',
      }),
      keepUnusedDataFor: 300,
      providesTags: ['Onboarding'],
    }),
    updateOnboardingState: builder.mutation<OnboardingStateResponse, UpdateOnboardingStateInput>({
      query: (body) => ({
        url: '/onboarding/state',
        method: 'PATCH',
        data: body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(onboardingApi.util.upsertQueryData('getOnboardingState', undefined, data));
        } catch {
          // handled by the caller
        }
      },
    }),
    completeOnboarding: builder.mutation<CompleteOnboardingResponse, CompleteOnboardingInput | void>({
      query: (body) => ({
        url: '/onboarding/complete',
        method: 'POST',
        data: body ?? {},
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(onboardingApi.util.upsertQueryData('getOnboardingState', undefined, data.state));
        } catch {
          // handled by the caller
        }
      },
    }),
  }),
});

export const {
  useCompleteOnboardingMutation,
  useGetOnboardingStateQuery,
  useUpdateOnboardingStateMutation,
} = onboardingApi;
