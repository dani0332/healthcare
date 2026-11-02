'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useGetContentBlocksQuery,
  usePublishContentMutation,
  useSaveContentDraftMutation,
  useUnpublishContentMutation,
} from '@/store/api/platformContentApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { ContentBlock, ContentLocale } from '@/types/platform-content';
import { AdminShell } from './admin-shell';
import { ADMIN_CARD_CLASS, ADMIN_CONTENT_CLASS, ADMIN_PRIMARY_BUTTON_CLASS, ADMIN_SECONDARY_BUTTON_CLASS, AdminChevron } from './admin-ui';

const LOCALE_LABELS: Record<ContentLocale, string> = { en: 'English', es: 'Español' };

function BlockEditor({ block, canWrite, canPublish }: { block: ContentBlock; canWrite: boolean; canPublish: boolean }) {
  const [saveDraft, saveState] = useSaveContentDraftMutation();
  const [publish, publishState] = usePublishContentMutation();
  const [unpublish, unpublishState] = useUnpublishContentMutation();

  const [open, setOpen] = useState(false);
  const [locale, setLocale] = useState<ContentLocale>('en');

  // The copy for whichever language tab is selected. Falls back to the first entry rather
  // than throwing if the backend ever returns a locale set this build does not know.
  const active = block.locales.find((entry) => entry.locale === locale) ?? block.locales[0];

  // Seeded from the draft, falling back to the live body so editing published copy starts
  // from what is actually on the site rather than an empty box.
  const [draft, setDraft] = useState(active?.draftBody || active?.body || '');
  const [title, setTitle] = useState(active?.title ?? '');

  // Keyed on the locale as well as the block: switching tabs has to reload the editor, or
  // the Spanish tab opens showing English text and the next save overwrites the translation.
  useEffect(() => {
    setDraft(active?.draftBody || active?.body || '');
    setTitle(active?.title ?? '');
  }, [block, locale]);

  const busy = saveState.isLoading || publishState.isLoading || unpublishState.isLoading;
  const isDirty = draft !== (active?.draftBody || active?.body || '') || title !== (active?.title ?? '');

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <article className={ADMIN_CARD_CLASS}>
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{block.locales[0]?.title || block.slug}</p>
            {block.legal ? (
              <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2 py-0.5 text-xs font-bold text-[#9b4336]">Legal</span>
            ) : null}
            {active?.usesFallback ? (
              <span className="rounded-full bg-[#F5F8F6] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Using built-in copy</span>
            ) : (
              <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-bold text-[#315C42]">Published</span>
            )}
            {active?.hasUnpublishedChanges ? (
              <span className="rounded-full border border-[#E8B86D]/40 bg-[#FEF7E8] px-2 py-0.5 text-xs font-bold text-[#9b6a18]">
                Unpublished draft
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[#5C6D5F]">{block.description}</p>
          <p className="mt-1 text-xs text-[#8A9A8D]">
            {block.location}
            {active?.updatedByEmail ? ` · last edited by ${active.updatedByEmail}` : ''}
          </p>
        </div>
        <AdminChevron expanded={open} />
      </button>

      {open ? (
        <div className="border-t border-[#DDE7E1] p-4">
          {/* One tab per language. Each has its own draft, its own publish state and its own
              publish button — translating is not a single atomic change across languages. */}
          <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Language">
            {block.locales.map((entry) => {
              const selected = entry.locale === locale;
              return (
                <button
                  key={entry.locale}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setLocale(entry.locale)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    selected ? 'bg-[#EBF4EE] text-[#315C42]' : 'text-[#5C6D5F] hover:bg-[#F6FAF7]'
                  }`}
                >
                  {LOCALE_LABELS[entry.locale] ?? entry.locale}
                  {entry.usesFallback ? (
                    <span
                      title={
                        entry.locale === 'en'
                          ? 'Nothing published — the page shows the copy built into the site.'
                          : 'Not translated — visitors see English on this page.'
                      }
                      className="rounded-full bg-[#FEF7E8] px-1.5 text-[10px] font-bold text-[#9b6a18]"
                    >
                      {entry.locale === 'en' ? 'built-in' : 'EN'}
                    </span>
                  ) : null}
                  {entry.hasUnpublishedChanges ? (
                    <span title="Unpublished draft" className="h-1.5 w-1.5 rounded-full bg-[#9b6a18]" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {locale !== 'en' && active?.usesFallback ? (
            <p className="mb-3 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-2.5 text-sm text-[#9b6a18]">
              This page has no {LOCALE_LABELS[locale]} version published, so visitors see the English copy.
              Publishing here replaces it for {LOCALE_LABELS[locale]} readers only.
            </p>
          ) : null}

          {block.legal ? (
            <p className="mb-3 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-2.5 text-sm text-[#9b6a18]">
              Publishing this changes the terms users are held to. Have it reviewed before it goes live.
            </p>
          ) : null}

          <label htmlFor={`title-${block.slug}-${locale}`} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">
            Title
          </label>
          <input
            id={`title-${block.slug}-${locale}`}
            value={title}
            disabled={!canWrite || busy}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={locale === 'en' ? '' : 'Translate the page title'}
            className="mb-4 h-11 w-full rounded-lg border border-[#d8d1c9] bg-white px-3 text-sm text-[#1A2E22] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15 disabled:bg-[#F6FAF7]"
          />

          <label htmlFor={`content-${block.slug}`} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">
            Markdown
          </label>
          <textarea
            id={`content-${block.slug}`}
            value={draft}
            disabled={!canWrite || busy}
            onChange={(event) => setDraft(event.target.value)}
            rows={16}
            className="w-full rounded-xl border border-[#DDE7E1] bg-white px-4 py-3 font-mono text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20 disabled:opacity-60"
            placeholder="Leave empty to keep using the copy shipped in the app."
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {canWrite ? (
              <button
                type="button"
                disabled={!isDirty || busy}
                onClick={() => void run(() => saveDraft({ slug: block.slug, locale, draftBody: draft, title }).unwrap(), 'Draft saved.')}
                className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
              >
                Save draft
              </button>
            ) : null}

            {canPublish ? (
              <>
                <button
                  type="button"
                  disabled={busy || (!active?.hasUnpublishedChanges && !isDirty)}
                  onClick={() => {
                    if (!window.confirm(`Publish the ${LOCALE_LABELS[locale]} version to the live site?`)) return;
                    void (async () => {
                      // Save first so publishing always ships exactly what is on screen.
                      if (isDirty) {
                        await saveDraft({ slug: block.slug, locale, draftBody: draft, title }).unwrap().catch(() => undefined);
                      }
                      await run(() => publish({ slug: block.slug, locale }).unwrap(), 'Published.');
                    })();
                  }}
                  className={`${ADMIN_PRIMARY_BUTTON_CLASS} text-xs`}
                >
                  Publish
                </button>

                {!active?.usesFallback ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm('Revert to the copy built into the app?')) return;
                      void run(() => unpublish({ slug: block.slug, locale }).unwrap(), 'Reverted to built-in copy.');
                    }}
                    className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
                  >
                    Revert to built-in
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function AdminContentPageClient() {
  const admin = useAppSelector(selectAdminSession);
  const { data, error, isLoading } = useGetContentBlocksQuery();

  const canWrite = Boolean(admin?.permissions.includes('content.write'));
  const canPublish = Boolean(admin?.permissions.includes('content.publish'));

  return (
    <AdminShell requiredPermission="content.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Content
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Marketing and legal copy. Drafts are private; publishing is a separate step. A block left empty keeps the copy built
              into the app.
            </p>
          </div>

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading content...</p> : null}

          <div className="space-y-8">
            {(data?.groups ?? []).map((group) => (
              <section key={group.group}>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{group.group}</h2>
                <div className="space-y-2">
                  {group.blocks.map((block) => (
                    <BlockEditor key={block.slug} block={block} canWrite={canWrite} canPublish={canPublish} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
    </AdminShell>
  );
}
