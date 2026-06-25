import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { BillCreateInput, BillQuery, BillRecord, BillStatusUpdateInput, BillUpdateInput } from '@/types/bills';

type BillDeleteResponse = {
  message?: string;
};

export const billsApi = createApi({
  reducerPath: 'billsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Bills'],
  endpoints: (builder) => ({
    getBills: builder.query<BillRecord[], BillQuery | void>({
      query: (query) => ({
        url: '/bills',
        method: 'GET',
        params: query,
      }),
      providesTags: (result) =>
        result ? [{ type: 'Bills', id: 'LIST' }, ...result.map((bill) => ({ type: 'Bills' as const, id: bill.id }))] : [{ type: 'Bills', id: 'LIST' }],
    }),
    createBill: builder.mutation<BillRecord, BillCreateInput>({
      query: (body) => ({
        url: '/bills',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Bills', id: 'LIST' }],
    }),
    updateBill: builder.mutation<BillRecord, { billId: string; data: BillUpdateInput }>({
      query: ({ billId, data }) => ({
        url: `/bills/${encodeURIComponent(billId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'Bills', id: 'LIST' }, { type: 'Bills', id: arg.billId }],
    }),
    updateBillStatus: builder.mutation<BillRecord, BillStatusUpdateInput>({
      query: ({ billId, ...data }) => ({
        url: `/bills/${encodeURIComponent(billId)}/status`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'Bills', id: 'LIST' }, { type: 'Bills', id: arg.billId }],
    }),
    uploadBillReceipt: builder.mutation<BillRecord, { billId: string; file: File }>({
      query: ({ billId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/bills/${encodeURIComponent(billId)}/receipt`,
          method: 'POST',
          data: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
      invalidatesTags: (_result, _error, arg) => [{ type: 'Bills', id: 'LIST' }, { type: 'Bills', id: arg.billId }],
    }),
    deleteBill: builder.mutation<BillDeleteResponse, string>({
      query: (billId) => ({
        url: `/bills/${encodeURIComponent(billId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, billId) => [{ type: 'Bills', id: 'LIST' }, { type: 'Bills', id: billId }],
    }),
  }),
});

export const {
  useCreateBillMutation,
  useDeleteBillMutation,
  useGetBillsQuery,
  useUpdateBillMutation,
  useUpdateBillStatusMutation,
  useUploadBillReceiptMutation,
} = billsApi;
