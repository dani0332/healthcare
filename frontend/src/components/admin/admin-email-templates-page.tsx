'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useGetEmailTemplatesQuery,
  usePreviewEmailTemplateMutation,
  useResetEmailTemplateMutation,
  useUpdateEmailTemplateMutation,
  type EmailTemplate,
  type EmailTemplateContent,
} from '@/store/api/emailTemplatesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import { AdminShell } from './admin-shell';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
} from './admin-ui';

/** The fields an admin edits, in the order they appear in the message. */
const FIELDS: { key: keyof EmailTemplateContent; label: string; hint: string; multiline?: boolean }[] = [
  { key: 'subject', label: 'Subject line', hint: 'What shows in the inbox list.' },
  { key: 'preheader', label: 'Preview text', hint: 'The grey line after the subject in most inboxes.' },
  { key: 'heading', label: 'Heading', hint: 'The large text at the top of the message.' },
  { key: 'greeting', label: 'Greeting', hint: 'e.g. “Hi Sam,”. Leave empty for no greeting.' },
  { key: 'intro', label: 'Main message', hint: 'The paragraph above the button.', multiline: true },
  { key: 'actionText', label: 'Button label', hint: 'The text on the button.' },
  { key: 'footerNote', label: 'Note under the button', hint: '', multiline: true },
  { key: 'legalNote', label: 'Why they received it', hint: 'The small print at the very bottom.', multiline: true },
];

function contentEquals(left: EmailTemplateContent, right: EmailTemplateContent) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function TemplateEditor({ template }: { template: EmailTemplate }) {
  const session = useAppSelector(selectAdminSession);
  const canWrite = Boolean(session?.permissions.includes('email_templates.write'));

  const [draft, setDraft] = useState<EmailTemplateContent>(template.content);
  const [preview, setPreview] = useState<EmailTemplateContent | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [save, saveState] = useUpdateEmailTemplateMutation();
  const [runPreview, previewState] = usePreviewEmailTemplateMutation();
  const [reset, resetState] = useResetEmailTemplateMutation();

  // Switching template in the sidebar has to replace the draft, or edits bleed across.
  useEffect(() => {
    setDraft(template.content);
    setPreview(null);
  }, [template.key, template.content]);

  const dirty = !contentEquals(draft, template.content);
  const isDefault = contentEquals(draft, template.defaults);

  const setField = (key: keyof EmailTemplateContent, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const handleSave = async () => {
    try {
      await save({ key: template.key, content: draft }).unwrap();
      toast.success('Email updated. New messages use this wording.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save this email.'));
    }
  };

  const handlePreview = async () => {
    try {
      const result = await runPreview({ key: template.key, content: draft }).unwrap();
      setPreview(result.rendered);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not preview this email.'));
    }
  };

  const handleReset = async () => {
    try {
      const restored = await reset(template.key).unwrap();
      setDraft(restored.content);
      setPreview(null);
      setConfirmReset(false);
      toast.success('Reset to the wording that ships with the app.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not reset this email.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${ADMIN_CARD_CLASS} p-5`}>
        <h2 className="text-lg font-bold text-[#1A2E22]">{template.label}</h2>
        <p className="mt-1 text-sm text-[#5C6D5F]">{template.description}</p>
        <p className="mt-2 text-sm text-[#5C6D5F]">
          <span className="font-semibold text-[#1A2E22]">Sent:</span> {template.trigger}
        </p>

        {template.placeholders.length ? (
          <div className="mt-4 rounded-lg border border-[#E6EDEB] bg-[#F8FAF9] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#5C6D5F]">Placeholders</p>
            <p className="mt-1 text-xs leading-5 text-[#5C6D5F]">
              Type these anywhere in the wording and they are replaced when the email is sent.
            </p>
            <ul className="mt-3 space-y-1.5">
              {template.placeholders.map((placeholder) => (
                <li key={placeholder.token} className="text-xs text-[#5C6D5F]">
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[#108135]">{`{{${placeholder.token}}}`}</code>{' '}
                  {placeholder.description}
                  {placeholder.required ? (
                    <span className="ml-1 font-semibold text-[#9B4336]">Required — the email cannot be saved without it.</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className={`${ADMIN_CARD_CLASS} p-5`}>
        <div className="space-y-4">
          {FIELDS.map((field) => (
            <div key={field.key}>
              <label className={ADMIN_LABEL_CLASS} htmlFor={`field-${field.key}`}>
                {field.label}
              </label>
              {field.multiline ? (
                <textarea
                  id={`field-${field.key}`}
                  rows={3}
                  disabled={!canWrite}
                  value={(draft[field.key] as string | undefined) ?? ''}
                  onChange={(event) => setField(field.key, event.target.value)}
                  className={`${ADMIN_INPUT_CLASS} resize-y`}
                />
              ) : (
                <input
                  id={`field-${field.key}`}
                  disabled={!canWrite}
                  value={(draft[field.key] as string | undefined) ?? ''}
                  onChange={(event) => setField(field.key, event.target.value)}
                  className={ADMIN_INPUT_CLASS}
                />
              )}
              {field.hint ? <p className="mt-1 text-xs text-[#5C6D5F]">{field.hint}</p> : null}
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#E6EDEB] pt-5">
          <button type="button" onClick={() => void handlePreview()} disabled={previewState.isLoading} className={ADMIN_SECONDARY_BUTTON_CLASS}>
            {previewState.isLoading ? 'Previewing...' : 'Preview'}
          </button>
          {canWrite ? (
            <>
              <button type="button" onClick={() => void handleSave()} disabled={!dirty || saveState.isLoading} className={ADMIN_PRIMARY_BUTTON_CLASS}>
                {saveState.isLoading ? 'Saving...' : 'Save and publish'}
              </button>
              {template.isCustomised || !isDefault ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#D7B8B2] px-4 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FEF5F4]"
                >
                  Reset to default
                </button>
              ) : null}
            </>
          ) : (
            <span className="text-sm text-[#5C6D5F]">Your role can read these but not change them.</span>
          )}
          {dirty ? <span className="text-xs font-medium text-[#8b4a24]">Unsaved changes</span> : null}
        </div>

        {template.updatedAt ? (
          <p className="mt-3 text-xs text-[#5C6D5F]">
            Last edited {new Date(template.updatedAt).toLocaleString()}
            {template.updatedByEmail ? ` by ${template.updatedByEmail}` : ''}.
          </p>
        ) : (
          <p className="mt-3 text-xs text-[#5C6D5F]">Using the wording that ships with the app.</p>
        )}
      </div>

      {preview ? (
        <div className={`${ADMIN_CARD_CLASS} p-5`}>
          <h3 className="text-base font-bold text-[#1A2E22]">Preview</h3>
          <p className="mt-1 text-xs text-[#5C6D5F]">Rendered with sample values. Nothing has been sent.</p>
          <div className="mt-4 rounded-lg border border-[#E6EDEB] bg-white p-5">
            <p className="text-xs text-[#5C6D5F]">Subject</p>
            <p className="text-sm font-bold text-[#1A2E22]">{preview.subject}</p>
            {preview.preheader ? <p className="mt-1 text-xs text-[#8A9A8D]">{preview.preheader}</p> : null}
            <hr className="my-4 border-[#E6EDEB]" />
            <p className="text-xl font-bold text-[#1A2E22]">{preview.heading}</p>
            {preview.greeting ? <p className="mt-3 text-sm text-[#1A2E22]">{preview.greeting}</p> : null}
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#5C6D5F]">{preview.intro}</p>
            <p className="mt-4 inline-flex rounded-lg bg-[#108135] px-4 py-2 text-sm font-semibold text-white">
              {preview.actionText}
            </p>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#5C6D5F]">{preview.footerNote}</p>
            {preview.sections?.map((section) => (
              <div key={section.body} className="mt-4">
                {section.heading ? <p className="text-sm font-semibold text-[#1A2E22]">{section.heading}</p> : null}
                <p className="mt-1 text-sm leading-6 text-[#5C6D5F]">{section.body}</p>
              </div>
            ))}
            {preview.signOff?.length ? (
              <p className="mt-4 text-sm leading-6 text-[#1A2E22]">{preview.signOff.join('\n')}</p>
            ) : null}
            {preview.legalNote ? <p className="mt-4 text-xs text-[#8A9A8D]">{preview.legalNote}</p> : null}
          </div>
        </div>
      ) : null}

      {confirmReset ? (
        <ConfirmDialog
          title="Reset this email to its default wording?"
          body={`Your edits to "${template.label}" are discarded and the message returns to the wording that ships with the app.`}
          confirmLabel="Reset to default"
          isPending={resetState.isLoading}
          onConfirm={() => void handleReset()}
          onCancel={() => setConfirmReset(false)}
        />
      ) : null}
    </div>
  );
}

export function AdminEmailTemplatesPageClient() {
  const { data, isLoading, isError } = useGetEmailTemplatesQuery();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const templates = useMemo(() => data?.templates ?? [], [data?.templates]);
  const selected = templates.find((template) => template.key === selectedKey) ?? templates[0] ?? null;

  const grouped = useMemo(() => {
    const map = new Map<string, EmailTemplate[]>();
    templates.forEach((template) => map.set(template.group, [...(map.get(template.group) ?? []), template]));
    return [...map.entries()];
  }, [templates]);

  return (
    <AdminShell requiredPermission="email_templates.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Email templates
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              The wording of the emails Welluna sends. Changes apply to messages sent from now on.
            </p>
          </div>

          {isError ? (
            <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
              We could not load the email templates.
            </p>
          ) : isLoading ? (
            <p className="text-sm text-[#5C6D5F]">Loading templates...</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(220px,0.5fr)_minmax(0,1.5fr)]">
              <nav className={`${ADMIN_CARD_CLASS} h-fit overflow-hidden`} aria-label="Email templates">
                {grouped.map(([group, items]) => (
                  <div key={group}>
                    <p className="border-b border-[#E6EDEB] bg-[#F4F6F5] px-4 py-2 text-xs font-bold uppercase tracking-[0.1em] text-[#5C6D5F]">
                      {group}
                    </p>
                    {items.map((template) => (
                      <button
                        key={template.key}
                        type="button"
                        onClick={() => setSelectedKey(template.key)}
                        className={`flex w-full items-center justify-between gap-2 border-b border-[#EDF2EE] px-4 py-3 text-left text-sm transition last:border-b-0 ${
                          selected?.key === template.key ? 'bg-[#F1F8F3] font-semibold text-[#108135]' : 'text-[#1A2E22] hover:bg-[#F8FAF9]'
                        }`}
                      >
                        {template.label}
                        {template.isCustomised ? (
                          <span className="shrink-0 rounded bg-[#E8F3EB] px-1.5 py-0.5 text-[10px] font-semibold text-[#108135]">
                            Edited
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                ))}
              </nav>

              {selected ? <TemplateEditor key={selected.key} template={selected} /> : null}
            </div>
          )}
        </div>
      </main>
    </AdminShell>
  );
}
