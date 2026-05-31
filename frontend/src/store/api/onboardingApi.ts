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
      providesTags: ['Onboarding'],
    }),
    updateOnboardingState: builder.mutation<OnboardingStateResponse, UpdateOnboardingStateInput>({
      query: (body) => ({
        url: '/onboarding/state',
        method: 'PATCH',
        data: body,
      }),
      invalidatesTags: ['Onboarding'],
    }),
    completeOnboarding: builder.mutation<CompleteOnboardingResponse, CompleteOnboardingInput | void>({
      query: (body) => ({
        url: '/onboarding/complete',
        method: 'POST',
        data: body ?? {},
      }),
      invalidatesTags: ['Onboarding'],
    }),
  }),
});

export const {
  useCompleteOnboardingMutation,
  useGetOnboardingStateQuery,
  useUpdateOnboardingStateMutation,
} = onboardingApi;
