import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  Medication,
  MedicationCreateInput,
  MedicationQuery,
  MedicationStatusInput,
  MedicationUpdateInput,
} from '@/types/medications';

type MedicationDeleteResponse = {
  message?: string;
};

export const medicationsApi = createApi({
  reducerPath: 'medicationsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Medications'],
  endpoints: (builder) => ({
    getMedications: builder.query<Medication[], MedicationQuery | void>({
      query: (query) => ({
        url: '/medications',
        method: 'GET',
        params: query,
      }),
      providesTags: (result) =>
        result
          ? [
              { type: 'Medications', id: 'LIST' },
              ...result.map((medication) => ({ type: 'Medications' as const, id: medication.id })),
            ]
          : [{ type: 'Medications', id: 'LIST' }],
    }),
    getMedication: builder.query<Medication, string>({
      query: (medicationId) => ({
        url: `/medications/${encodeURIComponent(medicationId)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, medicationId) => [{ type: 'Medications', id: medicationId }],
    }),
    createMedication: builder.mutation<Medication, MedicationCreateInput>({
      query: (body) => ({
        url: '/medications',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Medications', id: 'LIST' }],
    }),
    updateMedication: builder.mutation<Medication, { medicationId: string; data: MedicationUpdateInput }>({
      query: ({ medicationId, data }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: 'LIST' },
        { type: 'Medications', id: arg.medicationId },
      ],
    }),
    updateMedicationStatus: builder.mutation<Medication, { medicationId: string; data: MedicationStatusInput }>({
      query: ({ medicationId, data }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/status`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: 'LIST' },
        { type: 'Medications', id: arg.medicationId },
      ],
    }),
    deleteMedication: builder.mutation<MedicationDeleteResponse, string>({
      query: (medicationId) => ({
        url: `/medications/${encodeURIComponent(medicationId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, medicationId) => [
        { type: 'Medications', id: 'LIST' },
        { type: 'Medications', id: medicationId },
      ],
    }),
  }),
});

export const {
  useCreateMedicationMutation,
  useDeleteMedicationMutation,
  useGetMedicationQuery,
  useGetMedicationsQuery,
  useUpdateMedicationMutation,
  useUpdateMedicationStatusMutation,
} = medicationsApi;
