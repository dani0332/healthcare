
import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';
import type {
  AdminAuditResponse,
  AdminMessageResponse,
  AdminStats,
  AdminUserAuditResponse,
  AdminUsersResponse,
} from '@/types/admin';
import type { SubscriptionPlanKey } from '@/types/subscription';

export const adminApi = createApi({
  reducerPath: 'adminApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['AdminStats', 'AdminUsers', 'AdminAudit'],
  endpoints: (builder) => ({
    getAdminStats: builder.query<AdminStats, void>({
      query: () => ({ url: '/admin/stats', method: 'GET' }),
      providesTags: ['AdminStats'],
    }),
    getAdminUsers: builder.query<AdminUsersResponse, { search?: string; filter?: string; page?: number; pageSize?: number } | void>({
      query: (params) => ({ url: '/admin/users', method: 'GET', params }),
      providesTags: ['AdminUsers'],
    }),
    getAdminAudit: builder.query<AdminAuditResponse, { page?: number; limit?: number; filterEmail?: string; action?: string; resourceType?: string; userId?: string; profileId?: string } | void>({
      query: (params) => ({ url: '/admin/audit', method: 'GET', params }),
      providesTags: ['AdminAudit'],
    }),
    getAdminUserAudit: builder.query<AdminUserAuditResponse, string>({
      query: (userId) => ({ url: `/admin/users/${encodeURIComponent(userId)}/audit`, method: 'GET' }),
    }),
    sendAdminPasswordReset: builder.mutation<AdminMessageResponse, string>({
      query: (userId) => ({ url: `/admin/users/${encodeURIComponent(userId)}/password-reset`, method: 'POST' }),
    }),
    forceAdminSignOut: builder.mutation<AdminMessageResponse, string>({
      query: (userId) => ({ url: `/admin/users/${encodeURIComponent(userId)}/force-sign-out`, method: 'POST' }),
    }),
    setAdminUserPlan: builder.mutation<AdminMessageResponse, { userId: string; plan: SubscriptionPlanKey }>({
      query: ({ userId, plan }) => ({ url: `/admin/users/${encodeURIComponent(userId)}/plan`, method: 'PATCH', data: { plan } }),
      invalidatesTags: ['AdminUsers', 'AdminStats'],
    }),
    cancelAdminUserDeletion: builder.mutation<AdminMessageResponse, string>({
      query: (userId) => ({ url: `/admin/users/${encodeURIComponent(userId)}/cancel-deletion`, method: 'POST' }),
      invalidatesTags: ['AdminUsers', 'AdminStats'],
    }),
    deleteAdminUser: builder.mutation<AdminMessageResponse, string>({
      query: (userId) => ({ url: `/admin/users/${encodeURIComponent(userId)}`, method: 'DELETE' }),
      invalidatesTags: ['AdminUsers', 'AdminStats'],
    }),
  }),
});

export const {
  useCancelAdminUserDeletionMutation,
  useDeleteAdminUserMutation,
  useForceAdminSignOutMutation,
  useGetAdminAuditQuery,
  useGetAdminStatsQuery,
  useGetAdminUserAuditQuery,
  useGetAdminUsersQuery,
  useSendAdminPasswordResetMutation,
  useSetAdminUserPlanMutation,
} = adminApi;
