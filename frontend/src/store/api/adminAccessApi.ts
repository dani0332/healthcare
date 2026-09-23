import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';
import type {
  AdminAccount,
  AdminAccountsResponse,
  AdminPermissionCatalog,
  AdminRole,
  AdminRoleInput,
  CreateAdminAccountInput,
  CreateAdminAccountResponse,
  UpdateAdminAccountInput,
} from '@/types/admin-access';

export const adminAccessApi = createApi({
  reducerPath: 'adminAccessApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['AdminAccounts', 'AdminRoles', 'AdminPermissions'],
  endpoints: (builder) => ({
    getAdminPermissionCatalog: builder.query<AdminPermissionCatalog, void>({
      query: () => ({ url: '/admin/access/permissions', method: 'GET' }),
      providesTags: ['AdminPermissions'],
    }),

    getAdminRoles: builder.query<{ roles: AdminRole[] }, void>({
      query: () => ({ url: '/admin/access/roles', method: 'GET' }),
      providesTags: ['AdminRoles'],
    }),
    createAdminRole: builder.mutation<AdminRole, AdminRoleInput>({
      query: (data) => ({ url: '/admin/access/roles', method: 'POST', data }),
      invalidatesTags: ['AdminRoles'],
    }),
    updateAdminRole: builder.mutation<AdminRole, { id: string } & Partial<AdminRoleInput>>({
      query: ({ id, ...data }) => ({ url: `/admin/access/roles/${encodeURIComponent(id)}`, method: 'PATCH', data }),
      // Editing a role changes what its holders can do, so the account list is stale too.
      invalidatesTags: ['AdminRoles', 'AdminAccounts'],
    }),
    deleteAdminRole: builder.mutation<{ deleted: boolean }, string>({
      query: (id) => ({ url: `/admin/access/roles/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['AdminRoles'],
    }),

    getAdminAccounts: builder.query<AdminAccountsResponse, { search?: string; status?: string; page?: number; pageSize?: number } | void>({
      query: (params) => ({ url: '/admin/access/admins', method: 'GET', params: params ?? undefined }),
      providesTags: ['AdminAccounts'],
    }),
    createAdminAccount: builder.mutation<CreateAdminAccountResponse, CreateAdminAccountInput>({
      query: (data) => ({ url: '/admin/access/admins', method: 'POST', data }),
      invalidatesTags: ['AdminAccounts', 'AdminRoles'],
    }),
    updateAdminAccount: builder.mutation<AdminAccount, UpdateAdminAccountInput>({
      query: ({ id, ...data }) => ({ url: `/admin/access/admins/${encodeURIComponent(id)}`, method: 'PATCH', data }),
      invalidatesTags: ['AdminAccounts', 'AdminRoles'],
    }),
    deleteAdminAccount: builder.mutation<{ deleted: boolean }, string>({
      query: (id) => ({ url: `/admin/access/admins/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['AdminAccounts', 'AdminRoles'],
    }),
    resetAdminAccountPassword: builder.mutation<{ temporaryPassword: string }, string>({
      query: (id) => ({ url: `/admin/access/admins/${encodeURIComponent(id)}/reset-password`, method: 'POST' }),
      invalidatesTags: ['AdminAccounts'],
    }),
    resetAdminAccountMfa: builder.mutation<AdminAccount, string>({
      query: (id) => ({ url: `/admin/access/admins/${encodeURIComponent(id)}/reset-mfa`, method: 'POST' }),
      invalidatesTags: ['AdminAccounts'],
    }),
    unlockAdminAccount: builder.mutation<AdminAccount, string>({
      query: (id) => ({ url: `/admin/access/admins/${encodeURIComponent(id)}/unlock`, method: 'POST' }),
      invalidatesTags: ['AdminAccounts'],
    }),
    forceSignOutAdminAccount: builder.mutation<{ signedOut: boolean }, string>({
      query: (id) => ({ url: `/admin/access/admins/${encodeURIComponent(id)}/force-sign-out`, method: 'POST' }),
      invalidatesTags: ['AdminAccounts'],
    }),
  }),
});

export const {
  useGetAdminPermissionCatalogQuery,
  useGetAdminRolesQuery,
  useCreateAdminRoleMutation,
  useUpdateAdminRoleMutation,
  useDeleteAdminRoleMutation,
  useGetAdminAccountsQuery,
  useCreateAdminAccountMutation,
  useUpdateAdminAccountMutation,
  useDeleteAdminAccountMutation,
  useResetAdminAccountPasswordMutation,
  useResetAdminAccountMfaMutation,
  useUnlockAdminAccountMutation,
  useForceSignOutAdminAccountMutation,
} = adminAccessApi;
