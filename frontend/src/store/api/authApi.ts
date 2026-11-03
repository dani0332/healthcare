import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import { authSlice } from '@/store/slices/authSlice';
import { profileSlice } from '@/store/slices/profileSlice';
import { profilesApi } from './profilesApi';
// One-way import: usersApi does not import this module, so there is no cycle.
import { usersApi } from './usersApi';
import type {
  AuthResponse,
  ChangePasswordFormValues,
  ForgotPasswordFormValues,
  LoginFormValues,
  MfaVerifyFormValues,
  ResetPasswordFormValues,
  SignupFormValues,
  VerifyEmailFormValues,
  VerifyLoginMfaFormValues,
  VerifyLoginFormValues,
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
    }),
    verifyEmail: builder.mutation<AuthResponse, VerifyEmailFormValues>({
      query: (body) => ({
        url: '/auth/verify-email',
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
    }),
    verifyLogin: builder.mutation<AuthResponse, VerifyLoginFormValues>({
      query: (body) => ({
        url: '/auth/verify-login',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data) && data.authenticated) {
            dispatch(authSlice.actions.setSession(data.user));
          }
        } catch {
          // handled by the caller
        }
      },
    }),
    verifyLoginMfa: builder.mutation<AuthResponse, VerifyLoginMfaFormValues>({
      query: (body) => ({
        url: '/auth/verify-login-mfa',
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
          if (hasUser(data) && data.authenticated) {
            dispatch(authSlice.actions.setSession(data.user));
          }
        } catch {
          // handled by the caller
        }
      },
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
          dispatch(profileSlice.actions.resetProfiles());
          dispatch(profilesApi.util.resetApiState());
        }
      },
    }),
    me: builder.query<AuthResponse, void>({
      query: () => ({
        url: '/auth/me',
        method: 'GET',
      }),
      keepUnusedDataFor: 300,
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
    }),
    resendVerification: builder.mutation<{ message?: string }, { email: string }>({
      query: (data) => ({
        url: '/auth/resend-verification',
        method: 'POST',
        data,
      }),
    }),
    forgotPassword: builder.mutation<{ message?: string }, ForgotPasswordFormValues>({
      query: (body) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        data: body,
      }),
    }),
    resetPassword: builder.mutation<AuthResponse, ResetPasswordFormValues>({
      query: (body) => ({
        url: '/auth/reset-password',
        method: 'POST',
        data: body,
      }),
    }),
    changePassword: builder.mutation<AuthResponse, ChangePasswordFormValues>({
      query: (body) => ({
        url: '/auth/change-password',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) dispatch(authSlice.actions.setSession(data.user));
        } catch {
          // handled by the caller
        }
      },
    }),
    /** Step one of changing the login email: sends a code to the new address. */
    requestEmailChange: builder.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({
        url: '/auth/change-email',
        method: 'POST',
        data: body,
      }),
    }),
    /** Step two: the code proves the new address, and the account moves to it. */
    confirmEmailChange: builder.mutation<AuthResponse, { code: string }>({
      query: (body) => ({
        url: '/auth/change-email/confirm',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (hasUser(data)) {
            dispatch(authSlice.actions.setSession(data.user));
            // Settings reads the user from `usersApi.getMe`, which this mutation does not
            // own. Without clearing it the new address only appeared after a reload.
            dispatch(usersApi.util.invalidateTags([{ type: 'Me', id: 'SELF' }]));
          }
        } catch {
          // handled by the caller
        }
      },
    }),
    resendLoginCode: builder.mutation<AuthResponse, void>({
      query: () => ({
        url: '/auth/resend-login-code',
        method: 'POST',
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
    }),
  }),
});

export const {
  useChangePasswordMutation,
  useRequestEmailChangeMutation,
  useConfirmEmailChangeMutation,
  useForgotPasswordMutation,
  useResendVerificationMutation,
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useMfaSetupMutation,
  useMfaVerifyMutation,
  useRefreshMutation,
  useResendLoginCodeMutation,
  useRegisterMutation,
  useResetPasswordMutation,
  useVerifyEmailMutation,
  useVerifyLoginMfaMutation,
  useVerifyLoginMutation,
} = authApi;
