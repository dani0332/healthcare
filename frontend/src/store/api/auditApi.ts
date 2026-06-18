import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { AuditLogQuery, AuditLogResponse } from '@/types/audit';

export const auditApi = createApi({
  reducerPath: 'auditApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['AuditLog'],
  endpoints: (builder) => ({
    getAuditLog: builder.query<AuditLogResponse, AuditLogQuery | void>({
      query: (params) => ({
        url: '/audit-log',
        method: 'GET',
        params,
      }),
      providesTags: ['AuditLog'],
    }),
  }),
});

export const { useGetAuditLogQuery } = auditApi;
