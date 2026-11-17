'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { getApiErrorMessage } from '@/lib/api-client';
import { useUpdateDocumentMutation } from '@/store/api/documentsApi';
import type { CareDocument, DocumentCategory } from '@/types/documents';
import { DOCUMENT_CATEGORY_LABELS } from './document-categories';

const categoryOptions: ThemedSelectOption<DocumentCategory>[] = Object.entries(DOCUMENT_CATEGORY_LABELS).map(
  ([value, label]) => ({ value: value as DocumentCategory, label }),
);

/**
 * Corrects a document's name, category, or description.
 *
 * The file is replaced separately. Renaming a mis-titled scan and swapping the scan itself
 * are different intentions, and one dialog offering both invites doing the second by
 * accident while meaning the first.
 */
export function DocumentEditDialog({ document, onClose }: { document: CareDocument; onClose: () => void }) {
  const [updateDocument, state] = useUpdateDocumentMutation();
  const [name, setName] = useState(document.name);
  const [category, setCategory] = useState<DocumentCategory>(document.category);
  const [description, setDescription] = useState(document.description ?? '');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !state.isLoading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, state.isLoading]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    const trimmed = name.trim();
    if (!trimmed) {
      toast.error('A document needs a name.');
      return;
    }

    try {
      await updateDocument({
        documentId: document.id,
        profileId: document.profileId,
        name: trimmed,
        category,
        // An emptied box is a cleared description, which the server distinguishes from one
        // that was never sent.
        description: description.trim() || null,
      }).unwrap();
      toast.success('Document updated.');
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update this document.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="document-edit-title"
      onClick={() => !state.isLoading && onClose()}
    >
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#DCE8E0] bg-white p-6 shadow-xl"
      >
        <h2 id="document-edit-title" className="text-xl font-bold text-[#1A2E22]">
          Edit document details
        </h2>
        <p className="mt-1 text-sm text-[#789087]">The stored file is not changed.</p>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1E2E28]" htmlFor="document-name">
              Name
            </label>
            <input
              id="document-name"
              value={name}
              maxLength={300}
              onChange={(event) => setName(event.target.value)}
              className="h-11 w-full rounded-lg border border-[#DCE8E0] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1E2E28]" htmlFor="document-category">
              Category
            </label>
            <ThemedSelect
              id="document-category"
              ariaLabel="Category"
              value={category}
              options={categoryOptions}
              onChange={(value) => setCategory(value)}
              variant="field"
              className="w-full rounded-lg border border-[#DCE8E0] bg-white px-3 text-sm text-[#1A2E22]"
              menuWidth={300}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1E2E28]" htmlFor="document-description">
              Description <span className="font-normal text-[#8A9A8D]">(optional)</span>
            </label>
            <textarea
              id="document-description"
              value={description}
              rows={3}
              maxLength={4000}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What this document is, or why it matters..."
              className="w-full resize-none rounded-lg border border-[#DCE8E0] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            />
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <button
            type="submit"
            disabled={state.isLoading}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[#0B8738] px-4 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.isLoading ? 'Saving…' : 'Save changes'}
          </button>
          <button
            type="button"
            disabled={state.isLoading}
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-4 text-sm font-semibold text-[#315C42] transition hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
