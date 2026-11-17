import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from './admin-base-query';

export type EmailTemplatePlaceholder = {
  token: string;
  description: string;
  required: boolean;
};

export type EmailTemplateContent = {
  subject: string;
  heading: string;
  intro: string;
  actionText: string;
  footerNote: string;
  preheader?: string;
  greeting?: string;
  legalNote?: string;
  sections?: Array<{ heading?: string; body: string }>;
  signOff?: string[];
};

export type EmailTemplate = {
  key: string;
  label: string;
  group: string;
  description: string;
  /** When this email goes out, in plain words. */
  trigger: string;
  placeholders: EmailTemplatePlaceholder[];
  isCustomised: boolean;
  updatedAt: string | null;
  updatedByEmail: string | null;
  /** The wording that ships in code, so the console can offer a reset. */
  defaults: EmailTemplateContent;
  content: EmailTemplateContent;
};

export const emailTemplatesApi = createApi({
  reducerPath: 'emailTemplatesApi',
  baseQuery: adminBaseQuery(),
  tagTypes: ['EmailTemplates'],
  endpoints: (builder) => ({
    getEmailTemplates: builder.query<{ templates: EmailTemplate[] }, void>({
      query: () => ({ url: '/admin/email-templates', method: 'GET' }),
      providesTags: [{ type: 'EmailTemplates', id: 'LIST' }],
    }),
    previewEmailTemplate: builder.mutation<
      { key: string; rendered: EmailTemplateContent; sample: Record<string, string> },
      { key: string; content: EmailTemplateContent }
    >({
      query: ({ key, content }) => ({
        url: `/admin/email-templates/${encodeURIComponent(key)}/preview`,
        method: 'POST',
        data: content,
      }),
    }),
    updateEmailTemplate: builder.mutation<EmailTemplate, { key: string; content: EmailTemplateContent }>({
      query: ({ key, content }) => ({
        url: `/admin/email-templates/${encodeURIComponent(key)}`,
        method: 'PUT',
        data: content,
      }),
      invalidatesTags: [{ type: 'EmailTemplates', id: 'LIST' }],
    }),
    resetEmailTemplate: builder.mutation<EmailTemplate, string>({
      query: (key) => ({ url: `/admin/email-templates/${encodeURIComponent(key)}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'EmailTemplates', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetEmailTemplatesQuery,
  usePreviewEmailTemplateMutation,
  useResetEmailTemplateMutation,
  useUpdateEmailTemplateMutation,
} = emailTemplatesApi;
