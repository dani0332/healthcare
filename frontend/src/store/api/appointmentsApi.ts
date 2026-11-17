import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  Appointment,
  AppointmentCreateInput,
  AppointmentQuery,
  AppointmentUpdateInput,
  UpcomingAppointmentQuery,
} from '@/types/appointments';

type AppointmentDeleteResponse = {
  message?: string;
};

export const appointmentsApi = createApi({
  reducerPath: 'appointmentsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Appointments'],
  endpoints: (builder) => ({
    getAppointments: builder.query<Appointment[], AppointmentQuery | void>({
      query: (query) => ({
        url: '/appointments',
        method: 'GET',
        params: query,
      }),
      providesTags: (result) =>
        result
          ? [
              { type: 'Appointments', id: 'LIST' },
              ...result.map((appointment) => ({ type: 'Appointments' as const, id: appointment.id })),
            ]
          : [{ type: 'Appointments', id: 'LIST' }],
    }),
    getUpcomingAppointments: builder.query<Appointment[], UpcomingAppointmentQuery | void>({
      query: (query) => ({
        url: '/appointments/upcoming',
        method: 'GET',
        params: query,
      }),
      providesTags: [{ type: 'Appointments', id: 'UPCOMING' }],
    }),
    getAppointment: builder.query<Appointment, string>({
      query: (appointmentId) => ({
        url: `/appointments/${encodeURIComponent(appointmentId)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, appointmentId) => [{ type: 'Appointments', id: appointmentId }],
    }),
    searchAppointmentSpecialties: builder.query<{ items: Array<{ id: string; name: string }> }, string>({
      query: (q) => ({
        url: '/appointments/specialties/search',
        method: 'POST',
        data: q ? { q } : {},
      }),
      keepUnusedDataFor: 3600,
    }),
    createAppointment: builder.mutation<Appointment, AppointmentCreateInput>({
      query: (body) => ({
        url: '/appointments',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [
        { type: 'Appointments', id: 'LIST' },
        { type: 'Appointments', id: 'UPCOMING' },
      ],
    }),
    updateAppointment: builder.mutation<Appointment, { appointmentId: string; data: AppointmentUpdateInput }>({
      query: ({ appointmentId, data }) => ({
        url: `/appointments/${encodeURIComponent(appointmentId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Appointments', id: 'LIST' },
        { type: 'Appointments', id: 'UPCOMING' },
        { type: 'Appointments', id: arg.appointmentId },
      ],
    }),
    /**
     * Its own endpoint rather than a date-only update: the server also returns the
     * appointment to `upcoming` and re-arms its reminder, so the two are not interchangeable.
     */
    rescheduleAppointment: builder.mutation<Appointment, { appointmentId: string; appointmentDate: string; reason?: string }>({
      query: ({ appointmentId, ...data }) => ({
        url: `/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
        method: 'PATCH',
        data,
      }),
      // UPCOMING matters as much as LIST here: a rescheduled appointment moves between the
      // two lists, so refreshing only one leaves it showing in both or neither.
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Appointments', id: 'LIST' },
        { type: 'Appointments', id: 'UPCOMING' },
        { type: 'Appointments', id: arg.appointmentId },
      ],
    }),
    uploadAppointmentAttachment: builder.mutation<Appointment, { appointmentId: string; file: File }>({
      query: ({ appointmentId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/appointments/${encodeURIComponent(appointmentId)}/attachment`,
          method: 'POST',
          data: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Appointments', id: 'LIST' },
        { type: 'Appointments', id: 'UPCOMING' },
        { type: 'Appointments', id: arg.appointmentId },
      ],
    }),
    deleteAppointment: builder.mutation<AppointmentDeleteResponse, string | { appointmentId: string; scope?: 'occurrence' | 'series' }>({
      query: (arg) => {
        const { appointmentId, scope } = typeof arg === 'string' ? { appointmentId: arg, scope: undefined } : arg;
        return {
          url: `/appointments/${encodeURIComponent(appointmentId)}`,
          method: 'DELETE',
          // Only sent when deleting a whole series, so an ordinary delete is unchanged.
          params: scope === 'series' ? { scope } : undefined,
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Appointments', id: 'LIST' },
        { type: 'Appointments', id: 'UPCOMING' },
        { type: 'Appointments', id: typeof arg === 'string' ? arg : arg.appointmentId },
      ],
    }),
    getCalendarSubscription: builder.query<{ url: string; webcalUrl: string; createdAt: string }, void>({
      query: () => ({ url: '/appointments/calendar/subscription', method: 'GET' }),
      providesTags: [{ type: 'Appointments', id: 'CALENDAR-FEED' }],
    }),
    rotateCalendarSubscription: builder.mutation<{ url: string; webcalUrl: string; createdAt: string }, void>({
      query: () => ({ url: '/appointments/calendar/subscription/rotate', method: 'POST' }),
      invalidatesTags: [{ type: 'Appointments', id: 'CALENDAR-FEED' }],
    }),
  }),
});

export const {
  useCreateAppointmentMutation,
  useDeleteAppointmentMutation,
  useGetAppointmentQuery,
  useGetAppointmentsQuery,
  useGetUpcomingAppointmentsQuery,
  useSearchAppointmentSpecialtiesQuery,
  useUploadAppointmentAttachmentMutation,
  useUpdateAppointmentMutation,
  useRescheduleAppointmentMutation,
  useGetCalendarSubscriptionQuery,
  useRotateCalendarSubscriptionMutation,
} = appointmentsApi;
