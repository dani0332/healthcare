import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  CareDocument,
  DocumentCategory,
  DocumentDownloadResponse,
  DocumentUploadInput,
} from '@/types/documents';

type DeleteDocumentResponse = {
  message: string;
};

export const documentsApi = createApi({
  reducerPath: 'documentsApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Documents'],
  endpoints: (builder) => ({
    getDocuments: builder.query<CareDocument[], string>({
      query: (profileId) => ({
        url: '/documents',
        method: 'GET',
        params: { profileId },
      }),
      providesTags: (result, _error, profileId) =>
        result
          ? [
              { type: 'Documents', id: `LIST-${profileId}` },
              ...result.map((document) => ({ type: 'Documents' as const, id: document.id })),
            ]
          : [{ type: 'Documents', id: `LIST-${profileId}` }],
    }),
    uploadDocument: builder.mutation<CareDocument, DocumentUploadInput>({
      query: ({ profileId, name, description, category, file }) => {
        const formData = new FormData();
        formData.append('profileId', profileId);
        formData.append('name', name);
        formData.append('description', description ?? '');
        formData.append('category', category);
        formData.append('file', file);

        return {
          url: '/documents/upload',
          method: 'POST',
          data: formData,
        };
      },
      invalidatesTags: (_result, _error, arg) => [{ type: 'Documents', id: `LIST-${arg.profileId}` }],
    }),
    updateDocument: builder.mutation<
      CareDocument,
      { documentId: string; profileId: string; name?: string; description?: string | null; category?: DocumentCategory }
    >({
      query: ({ documentId, name, description, category }) => ({
        url: `/documents/${encodeURIComponent(documentId)}`,
        method: 'PATCH',
        // Only what changed. Sending `description: undefined` would be dropped by JSON
        // anyway, but being explicit keeps "not sent" distinct from "clear it" — the server
        // treats an explicit null as a clear.
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(category !== undefined ? { category } : {}),
        },
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Documents', id: `LIST-${arg.profileId}` },
        { type: 'Documents', id: arg.documentId },
      ],
    }),
    replaceDocumentFile: builder.mutation<CareDocument, { documentId: string; profileId: string; file: File }>({
      query: ({ documentId, file }) => {
        const formData = new FormData();
        formData.append('file', file);

        return {
          url: `/documents/${encodeURIComponent(documentId)}/file`,
          method: 'POST',
          data: formData,
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Documents', id: `LIST-${arg.profileId}` },
        { type: 'Documents', id: arg.documentId },
      ],
    }),
    deleteDocument: builder.mutation<DeleteDocumentResponse, { documentId: string; profileId: string }>({
      query: ({ documentId }) => ({
        url: `/documents/${encodeURIComponent(documentId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Documents', id: `LIST-${arg.profileId}` },
        { type: 'Documents', id: arg.documentId },
      ],
    }),
    getDocumentDownloadUrl: builder.mutation<DocumentDownloadResponse, string>({
      query: (documentId) => ({
        url: `/documents/${encodeURIComponent(documentId)}/download-url`,
        method: 'GET',
      }),
    }),
  }),
});

export const {
  useDeleteDocumentMutation,
  useGetDocumentDownloadUrlMutation,
  useGetDocumentsQuery,
  useReplaceDocumentFileMutation,
  useUpdateDocumentMutation,
  useUploadDocumentMutation,
} = documentsApi;
