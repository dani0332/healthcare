import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  Medication,
  MedicationCreateInput,
  MedicationCompleteDoseInput,
  MedicationDose,
  MedicationDoseInput,
  MedicationDoseLogEditInput,
  MedicationSkipDoseInput,
  MedicationDoseListQuery,
  MedicationDetailsResponse,
  MedicationImportInput,
  MedicationImportResponse,
  MedicationInteractionResponse,
  MedicationQuery,
  MedicationStatusInput,
  MedicationTodayDoseCountResponse,
  MedicationDosesResponse,
  MedicationUpcomingDosesQuery,
  MedicationUpdateInput,
} from '@/types/medications';

type MedicationDeleteResponse = {
  message?: string;
};

export type MedicationFrequency = {
  key: string;
  label: string;
  times: string[];
  intervalUnit: 'day' | 'week' | 'month' | null;
  intervalCount: number | null;
  maxScheduleDays: number | null;
  schedulable: boolean;
  aliases: string[];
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
    getMedicationFrequencies: builder.query<{ frequencies: MedicationFrequency[] }, void>({
      query: () => ({
        url: '/medications/frequencies',
        method: 'GET',
      }),
      keepUnusedDataFor: 3600,
    }),
    createMedication: builder.mutation<Medication, MedicationCreateInput>({
      query: (body) => ({
        url: '/medications',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Medications', id: 'LIST' }],
    }),
    importMedications: builder.mutation<MedicationImportResponse, MedicationImportInput>({
      query: (body) => ({
        url: '/medications/import',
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
    getTodayDoseCount: builder.query<MedicationTodayDoseCountResponse, { medicationId: string; date?: string }>({
      query: ({ medicationId, date }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/today-dose-count`,
        method: 'GET',
        params: date ? { date } : undefined,
      }),
      providesTags: (_result, _error, arg) => [{ type: 'Medications', id: `DOSE-COUNT-${arg.medicationId}` }],
    }),
    getDoses: builder.query<
      MedicationDosesResponse,
      { medicationId: string; date?: string; startDate?: string; endDate?: string }
    >({
      query: ({ medicationId, ...params }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/doses`,
        method: 'GET',
        params: Object.keys(params).length ? params : undefined,
      }),
      providesTags: (_result, _error, arg) => [{ type: 'Medications', id: `DOSES-${arg.medicationId}` }],
    }),
    getUpcomingDoses: builder.query<MedicationDosesResponse, MedicationUpcomingDosesQuery | void>({
      query: (params) => ({
        url: '/medications/upcoming-doses',
        method: 'GET',
        params: params ?? undefined,
      }),
      providesTags: [{ type: 'Medications', id: 'UPCOMING-DOSES' }],
    }),
    searchMedicationNames: builder.query<{ suggestions: string[] }, string>({
      query: (q) => ({
        url: '/medications/search',
        method: 'POST',
        data: { q },
      }),
      keepUnusedDataFor: 3600,
    }),
    getMedicationDetails: builder.query<MedicationDetailsResponse | null, string>({
      query: (name) => ({
        url: '/medications/details',
        method: 'POST',
        data: { name },
      }),
      keepUnusedDataFor: 3600,
    }),
    listProfileDoses: builder.query<MedicationDosesResponse, MedicationDoseListQuery>({
      query: (params) => ({
        url: '/medications/doses',
        method: 'GET',
        params,
      }),
      providesTags: (_result, _error, arg) => [
        { type: 'Medications', id: 'DOSE-HISTORY' },
        { type: 'Medications', id: `DOSE-HISTORY-${arg.profileId}` },
      ],
    }),
    uploadMedicationAttachment: builder.mutation<Medication, { medicationId: string; file: File }>({
      query: ({ medicationId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/medications/${encodeURIComponent(medicationId)}/attachment`,
          method: 'POST',
          data: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: 'LIST' },
        { type: 'Medications', id: arg.medicationId },
      ],
    }),
    checkMedicationInteractions: builder.mutation<MedicationInteractionResponse, { medications: Array<{ id: string; name: string }> }>({
      query: (body) => ({
        url: '/medications/interactions',
        method: 'POST',
        data: body,
      }),
    }),
    recordDose: builder.mutation<MedicationDose, { medicationId: string; data: MedicationDoseInput }>({
      query: ({ medicationId, data }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/doses`,
        method: 'POST',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: `DOSE-COUNT-${arg.medicationId}` },
        { type: 'Medications', id: `DOSES-${arg.medicationId}` },
        { type: 'Medications', id: 'UPCOMING-DOSES' },
        { type: 'Medications', id: 'DOSE-HISTORY' },
        { type: 'Medications', id: 'LIST' },
      ],
    }),
    completeDose: builder.mutation<MedicationDose, { medicationId: string; doseId: string; data?: MedicationCompleteDoseInput }>({
      query: ({ medicationId, doseId, data }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/doses/${encodeURIComponent(doseId)}/complete`,
        method: 'PATCH',
        data: data ?? {},
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: `DOSE-COUNT-${arg.medicationId}` },
        { type: 'Medications', id: `DOSES-${arg.medicationId}` },
        { type: 'Medications', id: 'UPCOMING-DOSES' },
        { type: 'Medications', id: 'DOSE-HISTORY' },
        { type: 'Medications', id: 'LIST' },
      ],
    }),
    skipDose: builder.mutation<MedicationDose, { medicationId: string; doseId: string; data?: MedicationSkipDoseInput }>({
      query: ({ medicationId, doseId, data }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/doses/${encodeURIComponent(doseId)}/skip`,
        method: 'PATCH',
        data: data ?? {},
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: `DOSE-COUNT-${arg.medicationId}` },
        { type: 'Medications', id: `DOSES-${arg.medicationId}` },
        { type: 'Medications', id: 'UPCOMING-DOSES' },
        { type: 'Medications', id: 'DOSE-HISTORY' },
        { type: 'Medications', id: 'LIST' },
      ],
    }),
    /**
     * Correct an entry in the log.
     *
     * Invalidates the dose history and the per-medication list, but deliberately **not**
     * `UPCOMING-DOSES`: correcting last Tuesday's record says nothing about what is due now,
     * and refetching the dashboard tile after every edit made the Medications page flicker
     * for no reason.
     */
    editDoseLog: builder.mutation<
      MedicationDose,
      { medicationId: string; doseId: string; data: MedicationDoseLogEditInput }
    >({
      query: ({ medicationId, doseId, data }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/doses/${encodeURIComponent(doseId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: `DOSES-${arg.medicationId}` },
        { type: 'Medications', id: 'DOSE-HISTORY' },
      ],
    }),
    undoDose: builder.mutation<MedicationDose | { message?: string }, { medicationId: string; doseId: string }>({
      query: ({ medicationId, doseId }) => ({
        url: `/medications/${encodeURIComponent(medicationId)}/doses/${encodeURIComponent(doseId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Medications', id: `DOSE-COUNT-${arg.medicationId}` },
        { type: 'Medications', id: `DOSES-${arg.medicationId}` },
        { type: 'Medications', id: 'DOSE-HISTORY' },
        { type: 'Medications', id: 'LIST' },
      ],
    }),
  }),
});

export const {
  useCheckMedicationInteractionsMutation,
  useCreateMedicationMutation,
  useDeleteMedicationMutation,
  useEditDoseLogMutation,
  useListProfileDosesQuery,
  useLazyListProfileDosesQuery,
  useLazyGetMedicationDetailsQuery,
  useGetMedicationQuery,
  useGetMedicationFrequenciesQuery,
  useGetMedicationsQuery,
  useGetTodayDoseCountQuery,
  useGetDosesQuery,
  useGetUpcomingDosesQuery,
  useImportMedicationsMutation,
  useRecordDoseMutation,
  useCompleteDoseMutation,
  useSkipDoseMutation,
  useSearchMedicationNamesQuery,
  useUndoDoseMutation,
  useUploadMedicationAttachmentMutation,
  useUpdateMedicationMutation,
  useUpdateMedicationStatusMutation,
} = medicationsApi;
