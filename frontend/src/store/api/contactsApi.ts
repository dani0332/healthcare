import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type { ContactFavoriteInput, ContactQuery, ContactRecord, ContactUpsertInput } from '@/types/contacts';

type ContactDeleteResponse = {
  message?: string;
};

export const contactsApi = createApi({
  reducerPath: 'contactsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Contacts'],
  endpoints: (builder) => ({
    getContacts: builder.query<ContactRecord[], ContactQuery | void>({
      query: (query) => ({
        url: '/contacts',
        method: 'GET',
        params: query,
      }),
      providesTags: (result) =>
        result
          ? [{ type: 'Contacts', id: 'LIST' }, ...result.map((contact) => ({ type: 'Contacts' as const, id: contact.id }))]
          : [{ type: 'Contacts', id: 'LIST' }],
    }),
    createContact: builder.mutation<ContactRecord, ContactUpsertInput>({
      query: (body) => ({
        url: '/contacts',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: [{ type: 'Contacts', id: 'LIST' }],
    }),
    updateContact: builder.mutation<ContactRecord, { contactId: string; data: Partial<ContactUpsertInput> }>({
      query: ({ contactId, data }) => ({
        url: `/contacts/${encodeURIComponent(contactId)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Contacts', id: 'LIST' },
        { type: 'Contacts', id: arg.contactId },
      ],
    }),
    setContactFavorite: builder.mutation<ContactRecord, ContactFavoriteInput>({
      query: ({ contactId, isFavorite }) => ({
        url: `/contacts/${encodeURIComponent(contactId)}/favorite`,
        method: 'PATCH',
        data: { isFavorite },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Contacts', id: 'LIST' },
        { type: 'Contacts', id: arg.contactId },
      ],
    }),
    deleteContact: builder.mutation<ContactDeleteResponse, string>({
      query: (contactId) => ({
        url: `/contacts/${encodeURIComponent(contactId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, contactId) => [
        { type: 'Contacts', id: 'LIST' },
        { type: 'Contacts', id: contactId },
      ],
    }),
  }),
});

export const {
  useCreateContactMutation,
  useDeleteContactMutation,
  useGetContactsQuery,
  useSetContactFavoriteMutation,
  useUpdateContactMutation,
} = contactsApi;
