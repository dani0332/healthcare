import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import { authSlice } from '@/store/slices/authSlice';
import type {
  AuthResponse,
  ForgotPasswordFormValues,
  LoginFormValues,
  MfaVerifyFormValues,
  ResetPasswordFormValues,
  SignupFormValues,
  VerifyEmailFormValues,
} from '@/types/auth';

const hasUser = (response: AuthResponse) => Boolean(response.user);

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Auth'],
  endpoints: (builder) => ({
    register: builder.mutation<AuthResponse, SignupFormValues>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: ['Auth'],
    }),
    verifyEmail: builder.mutation<AuthResponse, VerifyEmailFormValues>({
      query: (body) => ({
        url: '/auth/verify-email',
        method: 'POST',
        data: body,
      }),
    }),
    login: builder.mutation<AuthResponse, LoginFormValues>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) {
            dispatch(authSlice.actions.setSession(data.user));
          }
        } catch {
          // handled by the caller
        }
      },
      invalidatesTags: ['Auth'],
    }),
    logout: builder.mutation<AuthResponse, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          await queryFulfilled;
        } finally {
          dispatch(authSlice.actions.clearSession());
        }
      },
      invalidatesTags: ['Auth'],
    }),
    me: builder.query<AuthResponse, void>({
      query: () => ({
        url: '/auth/me',
        method: 'GET',
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) {
            dispatch(authSlice.actions.setSession(data.user));
          } else {
            dispatch(authSlice.actions.clearSession());
          }
        } catch {
          dispatch(authSlice.actions.clearSession());
        }
      },
      providesTags: ['Auth'],
    }),
    refresh: builder.mutation<AuthResponse, void>({
      query: () => ({
        url: '/auth/refresh',
        method: 'POST',
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) {
            dispatch(authSlice.actions.setSession(data.user));
          }
        } catch {
          dispatch(authSlice.actions.clearSession());
        }
      },
      invalidatesTags: ['Auth'],
    }),
    forgotPassword: builder.mutation<{ message?: string }, ForgotPasswordFormValues>({
      query: (body) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        data: body,
      }),
    }),
    resetPassword: builder.mutation<{ message?: string }, ResetPasswordFormValues>({
      query: (body) => ({
        url: '/auth/reset-password',
        method: 'POST',
        data: body,
      }),
    }),
    mfaSetup: builder.mutation<AuthResponse, void>({
      query: () => ({
        url: '/auth/mfa/setup',
        method: 'POST',
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) {
            dispatch(authSlice.actions.setSession(data.user));
          }
        } catch {
          // handled by caller
        }
      },
      invalidatesTags: ['Auth'],
    }),
    mfaVerify: builder.mutation<AuthResponse, MfaVerifyFormValues>({
      query: (body) => ({
        url: '/auth/mfa/verify',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) {
            dispatch(authSlice.actions.setSession(data.user));
          }
        } catch {
          // handled by caller
        }
      },
      invalidatesTags: ['Auth'],
    }),
  }),
});

export const {
  useForgotPasswordMutation,
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useMfaSetupMutation,
  useMfaVerifyMutation,
  useRefreshMutation,
  useRegisterMutation,
  useResetPasswordMutation,
  useVerifyEmailMutation,
} = authApi;
