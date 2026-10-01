import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';
import type {
  AdminPlan,
  ContentBlock,
  ContentBlocksResponse,
  GuideDocument,
  MedicationFrequencyRow,
  PlanLimits,
  PreventiveRuleRow,
  ContentLocale,
} from '@/types/platform-content';

export const platformContentApi = createApi({
  reducerPath: 'platformContentApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['ContentBlocks', 'Frequencies', 'PreventiveRules', 'Guide', 'Plans'],
  endpoints: (builder) => ({
    getContentBlocks: builder.query<ContentBlocksResponse, void>({
      query: () => ({ url: '/admin/content/blocks', method: 'GET' }),
      providesTags: ['ContentBlocks'],
    }),
    // `locale` rides as a query parameter on all three, matching the backend, so saving the
    // Spanish draft cannot overwrite the English one.
    saveContentDraft: builder.mutation<ContentBlock, { slug: string; locale: ContentLocale; draftBody: string; title?: string }>({
      query: ({ slug, locale, ...data }) => ({
        url: `/admin/content/blocks/${encodeURIComponent(slug)}`,
        method: 'PATCH',
        params: { locale },
        data,
      }),
      invalidatesTags: ['ContentBlocks'],
    }),
    publishContent: builder.mutation<ContentBlock, { slug: string; locale: ContentLocale }>({
      query: ({ slug, locale }) => ({
        url: `/admin/content/blocks/${encodeURIComponent(slug)}/publish`,
        method: 'POST',
        params: { locale },
      }),
      invalidatesTags: ['ContentBlocks'],
    }),
    unpublishContent: builder.mutation<ContentBlock, { slug: string; locale: ContentLocale }>({
      query: ({ slug, locale }) => ({
        url: `/admin/content/blocks/${encodeURIComponent(slug)}/unpublish`,
        method: 'POST',
        params: { locale },
      }),
      invalidatesTags: ['ContentBlocks'],
    }),

    getFrequencies: builder.query<{ frequencies: MedicationFrequencyRow[]; usesFallback: boolean }, void>({
      query: () => ({ url: '/admin/content/catalogs/frequencies', method: 'GET' }),
      providesTags: ['Frequencies'],
    }),
    upsertFrequency: builder.mutation<MedicationFrequencyRow, { key: string } & Partial<MedicationFrequencyRow>>({
      query: ({ key, ...data }) => ({
        url: `/admin/content/catalogs/frequencies/${encodeURIComponent(key)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: ['Frequencies'],
    }),
    deactivateFrequency: builder.mutation<{ deactivated: boolean }, string>({
      query: (key) => ({ url: `/admin/content/catalogs/frequencies/${encodeURIComponent(key)}`, method: 'DELETE' }),
      invalidatesTags: ['Frequencies'],
    }),

    getPreventiveRules: builder.query<{ rules: PreventiveRuleRow[]; usesFallback: boolean }, void>({
      query: () => ({ url: '/admin/content/catalogs/preventive-rules', method: 'GET' }),
      providesTags: ['PreventiveRules'],
    }),
    upsertPreventiveRule: builder.mutation<PreventiveRuleRow, { id: string } & Partial<PreventiveRuleRow>>({
      query: ({ id, ...data }) => ({
        url: `/admin/content/catalogs/preventive-rules/${encodeURIComponent(id)}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: ['PreventiveRules'],
    }),

    getGuideDocuments: builder.query<{ documents: GuideDocument[] }, void>({
      query: () => ({ url: '/admin/content/catalogs/guide', method: 'GET' }),
      providesTags: ['Guide'],
    }),
    saveGuideDocument: builder.mutation<GuideDocument, { key: string; content: unknown[] }>({
      query: ({ key, content }) => ({
        url: `/admin/content/catalogs/guide/${encodeURIComponent(key)}`,
        method: 'PATCH',
        data: { content },
      }),
      invalidatesTags: ['Guide'],
    }),

    getAdminPlans: builder.query<{ plans: AdminPlan[] }, void>({
      query: () => ({ url: '/admin/content/plans', method: 'GET' }),
      providesTags: ['Plans'],
    }),
    updateAdminPlan: builder.mutation<
      { plans: AdminPlan[] },
      { key: string; limits?: Partial<PlanLimits> } & Partial<Omit<AdminPlan, 'key' | 'limits'>>
    >({
      query: ({ key, ...data }) => ({ url: `/admin/content/plans/${encodeURIComponent(key)}`, method: 'PATCH', data }),
      invalidatesTags: ['Plans'],
    }),
  }),
});

export const {
  useGetContentBlocksQuery,
  useSaveContentDraftMutation,
  usePublishContentMutation,
  useUnpublishContentMutation,
  useGetFrequenciesQuery,
  useUpsertFrequencyMutation,
  useDeactivateFrequencyMutation,
  useGetPreventiveRulesQuery,
  useUpsertPreventiveRuleMutation,
  useGetGuideDocumentsQuery,
  useSaveGuideDocumentMutation,
  useGetAdminPlansQuery,
  useUpdateAdminPlanMutation,
} = platformContentApi;
