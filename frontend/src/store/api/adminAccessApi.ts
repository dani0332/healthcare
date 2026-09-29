import { createApi } from '@reduxjs/toolkit/query/react';
import { adminAuthApi } from './adminAuthApi';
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

/**
 * Re-reads `/admin/auth/me` after a change that could alter the acting admin's own effective
 * permissions — editing a role they hold, or having their assignments changed in another tab.
 *
 * `adminAuthApi` is a separate `createApi` instance, so RTK Query's tag invalidation does not
 * cross between them; the dispatch below is what bridges the two. Without it the console
 * keeps rendering against the permission list captured at sign-in, and only a hard reload
 * would reveal that a section had appeared or disappeared.
 */
async function refreshAdminSessionPermissions(
  queryFulfilled: Promise<unknown>,
  dispatch: (action: unknown) => void,
) {
  try {
    await queryFulfilled;
    dispatch(adminAuthApi.util.invalidateTags(['AdminSession']));
  } catch {
    // A failed mutation changed nothing, so the cached session is still accurate.
  }
}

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
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await refreshAdminSessionPermissions(queryFulfilled, dispatch);
      },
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
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        await refreshAdminSessionPermissions(queryFulfilled, dispatch);
      },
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
