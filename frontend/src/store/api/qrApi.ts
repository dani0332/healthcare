import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import { normalizeQrVisibility } from '@/lib/qr-card';
import type { QrCardRecord, QrEmergencyPreferences, QrTokenResponse, QrVisibility } from '@/types/qr';

function buildQrVisibilityPayload(data: Partial<QrVisibility>) {
  return Object.fromEntries(
    Object.entries({
      showAge: data.show_age,
      showDateOfBirth: data.show_date_of_birth,
      showBloodType: data.show_blood_type,
      showMedicalConditions: data.show_medical_conditions,
      showAllergies: data.show_allergies,
      showMedications: data.show_medications,
      showMedicalDirectives: data.show_medical_directives,
      showPrescribingDoctors: data.show_prescribing_doctors,
      showPharmacy: data.show_pharmacy,
      showEmergencyContactName: data.show_emergency_contact_name,
      showEmergencyContactPhone: data.show_emergency_contact_phone,
      showPrimaryCareDoctor: data.show_primary_care_doctor,
      showInsurance: data.show_insurance,
      showPinnedNotes: data.show_pinned_notes,
      showPreferredHospital: data.show_preferred_hospital,
      showPreferredLanguage: data.show_preferred_language,
      showAdditionalEmergencyContacts: data.show_additional_emergency_contacts,
    }).filter(([, value]) => value !== undefined),
  );
}

export const qrApi = createApi({
  reducerPath: 'qrApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['QrCard'],
  endpoints: (builder) => ({
    getQrCard: builder.query<QrCardRecord, string>({
      query: (profileId) => ({
        url: `/qr/${encodeURIComponent(profileId)}/card`,
        method: 'GET',
      }),
      transformResponse: (response: QrCardRecord) => ({
        ...response,
        visibility: normalizeQrVisibility(response.visibility),
      }),
      providesTags: (_result, _error, profileId) => [{ type: 'QrCard', id: profileId }],
    }),
    getQrVisibility: builder.query<QrVisibility, string>({
      query: (profileId) => ({
        url: `/qr/${encodeURIComponent(profileId)}/visibility`,
        method: 'GET',
      }),
      transformResponse: (response: QrVisibility) => normalizeQrVisibility(response),
      providesTags: (_result, _error, profileId) => [{ type: 'QrCard', id: `${profileId}:visibility` }],
    }),
    updateQrVisibility: builder.mutation<QrVisibility, { profileId: string; data: Partial<QrVisibility> }>({
      query: ({ profileId, data }) => ({
        url: `/qr/${encodeURIComponent(profileId)}/visibility`,
        method: 'PATCH',
        data: buildQrVisibilityPayload(data),
      }),
      transformResponse: (response: QrVisibility) => normalizeQrVisibility(response),
      async onQueryStarted({ profileId }, { dispatch, queryFulfilled }) {
        try {
          const { data: savedVisibility } = await queryFulfilled;
          dispatch(qrApi.util.updateQueryData('getQrVisibility', profileId, () => savedVisibility));
          dispatch(
            qrApi.util.updateQueryData('getQrCard', profileId, (draft) => {
              draft.visibility = savedVisibility;
            }),
          );
        } catch {
          // The control component handles rollback and error messaging for optimistic updates.
        }
      },
    }),
    updateQrSettings: builder.mutation<QrEmergencyPreferences, { profileId: string; data: QrEmergencyPreferences }>({
      query: ({ profileId, data }) => ({
        url: `/qr/${encodeURIComponent(profileId)}/settings`,
        method: 'PATCH',
        data: {
          preferredHospitalName: data.preferred_hospital_name,
          preferredHospitalLocation: data.preferred_hospital_location,
          language: data.language,
          // The API reads camelCase and the card returns snake_case, so the per-contact
          // visibility flag has to be renamed on the way out or it is dropped silently.
          emergencyContacts: data.emergency_contacts.map((contact) => ({
            name: contact.name,
            phone: contact.phone,
            relationship: contact.relationship ?? undefined,
            showOnTag: contact.show_on_tag !== false,
          })),
        },
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: 'QrCard', id: arg.profileId }],
    }),
    regenerateQrToken: builder.mutation<QrTokenResponse, string>({
      query: (profileId) => ({
        url: `/qr/${encodeURIComponent(profileId)}/regenerate-token`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, profileId) => [{ type: 'QrCard', id: profileId }],
    }),
  }),
});

export const {
  useGetQrCardQuery,
  useGetQrVisibilityQuery,
  useRegenerateQrTokenMutation,
  useUpdateQrSettingsMutation,
  useUpdateQrVisibilityMutation,
} = qrApi;
