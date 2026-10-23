'use client';

import { useEffect } from 'react';

/**
 * A small confirmation before an action that writes.
 *
 * Marking a dose taken is a clinical record, not a UI toggle — someone reading the history
 * later takes it as fact that the medication was swallowed at that time. A mis-tap on a
 * phone should not be able to assert that silently, which is the whole reason this step
 * exists rather than acting on the first press.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  isPending = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Escape cancels, never confirms. The destructive-by-default reading of a stray
      // keypress should be "do nothing".
      if (event.key === 'Escape' && !isPending) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPending, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={() => !isPending && onCancel()}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{body}</p>

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            autoFocus
            disabled={isPending}
            onClick={onConfirm}
            className="inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-[#108135] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Saving…' : confirmLabel}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
