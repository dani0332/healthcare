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
import type { ContentBlock } from '@/types/platform-content';
import { AdminShell } from './admin-shell';

function BlockEditor({ block, canWrite, canPublish }: { block: ContentBlock; canWrite: boolean; canPublish: boolean }) {
  const [saveDraft, saveState] = useSaveContentDraftMutation();
  const [publish, publishState] = usePublishContentMutation();
  const [unpublish, unpublishState] = useUnpublishContentMutation();

  const [open, setOpen] = useState(false);
  // Seeded from the draft, falling back to the live body so editing published copy starts
  // from what is actually on the site rather than an empty box.
  const [draft, setDraft] = useState(block.draftBody || block.body);

  useEffect(() => {
    setDraft(block.draftBody || block.body);
  }, [block]);

  const busy = saveState.isLoading || publishState.isLoading || unpublishState.isLoading;
  const isDirty = draft !== (block.draftBody || block.body);

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <article className="rounded-xl border border-[#E8E0D8] bg-white">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{block.title}</p>
            {block.legal ? (
              <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2 py-0.5 text-xs font-bold text-[#9b4336]">Legal</span>
            ) : null}
            {block.usesFallback ? (
              <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Using built-in copy</span>
            ) : (
              <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-bold text-[#315C42]">Published</span>
            )}
            {block.hasUnpublishedChanges ? (
              <span className="rounded-full border border-[#E8B86D]/40 bg-[#FEF7E8] px-2 py-0.5 text-xs font-bold text-[#9b6a18]">
                Unpublished draft
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[#5C6D5F]">{block.description}</p>
          <p className="mt-1 text-xs text-[#8A9A8D]">
            {block.location}
            {block.updatedByEmail ? ` · last edited by ${block.updatedByEmail}` : ''}
          </p>
        </div>
        <span className={`text-xs text-[#8A9A8D] transition-transform ${open ? 'rotate-180' : ''}`}>v</span>
      </button>

      {open ? (
        <div className="border-t border-[#E8E0D8] p-4">
          {block.legal ? (
            <p className="mb-3 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-2.5 text-sm text-[#9b6a18]">
              Publishing this changes the terms users are held to. Have it reviewed before it goes live.
            </p>
          ) : null}

          <label htmlFor={`content-${block.slug}`} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">
            Markdown
          </label>
          <textarea
            id={`content-${block.slug}`}
            value={draft}
            disabled={!canWrite || busy}
            onChange={(event) => setDraft(event.target.value)}
            rows={16}
            className="w-full rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 font-mono text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20 disabled:opacity-60"
            placeholder="Leave empty to keep using the copy shipped in the app."
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {canWrite ? (
              <button
                type="button"
                disabled={!isDirty || busy}
                onClick={() => void run(() => saveDraft({ slug: block.slug, draftBody: draft }).unwrap(), 'Draft saved.')}
                className="rounded-full border border-[#3B6B4E] bg-white px-5 py-2 text-xs font-bold text-[#315C42] transition hover:bg-[#EBF4EE] disabled:opacity-40"
              >
                Save draft
              </button>
            ) : null}

            {canPublish ? (
              <>
                <button
                  type="button"
                  disabled={busy || (!block.hasUnpublishedChanges && !isDirty)}
                  onClick={() => {
                    if (!window.confirm(`Publish "${block.title}" to the live site?`)) return;
                    void (async () => {
                      // Save first so publishing always ships exactly what is on screen.
                      if (isDirty) {
                        await saveDraft({ slug: block.slug, draftBody: draft }).unwrap().catch(() => undefined);
                      }
                      await run(() => publish(block.slug).unwrap(), 'Published.');
                    })();
                  }}
                  className="rounded-full bg-[#3B6B4E] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#315C42] disabled:opacity-40"
                >
                  Publish
                </button>

                {!block.usesFallback ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm('Revert to the copy built into the app?')) return;
                      void run(() => unpublish(block.slug).unwrap(), 'Reverted to built-in copy.');
                    }}
                    className="rounded-full border border-[#E8E0D8] bg-white px-5 py-2 text-xs font-bold text-[#5C6D5F] transition hover:bg-[#F6FAF7] disabled:opacity-40"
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
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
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
