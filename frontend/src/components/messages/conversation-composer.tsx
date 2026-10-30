'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { MessagingAudience, MessagingDirectoryEntry } from '@/types/messaging';

const audienceLabel: Record<MessagingAudience, string> = {
  patient: 'Patient',
  caregiver: 'Caregiver',
  admin: 'Care team',
};

export type ComposerSubmission = {
  mode: 'direct' | 'group';
  entries: MessagingDirectoryEntry[];
  title: string;
  body: string;
};

/**
 * Picking people, for two jobs: starting a conversation, and adding members to a group that
 * already exists.
 *
 * One component because both are the same directory with the same search and the same
 * filters; `variant` decides whether there is a type switch, a name field, and a first
 * message. Two components would have meant two copies of the list.
 */
export function ConversationComposer({
  entries,
  isBusy,
  variant = 'new',
  onClose,
  onSubmit,
}: {
  entries: MessagingDirectoryEntry[];
  isBusy: boolean;
  variant?: 'new' | 'add';
  onClose: () => void;
  onSubmit: (submission: ComposerSubmission) => Promise<void>;
}) {
  const isAdding = variant === 'add';
  const [mode, setMode] = useState<'direct' | 'group'>(isAdding ? 'group' : 'direct');
  const [search, setSearch] = useState('');
  const [audience, setAudience] = useState<'all' | MessagingAudience>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isBusy, onClose]);

  const keyOf = (entry: MessagingDirectoryEntry) => `${entry.kind}:${entry.id}`;
  const multiSelect = isAdding || mode === 'group';

  const visible = useMemo(() => {
    const needle = search.toLowerCase().trim();
    return entries
      .filter((entry) => entry.audience !== 'admin')
      .filter((entry) => (audience === 'all' ? true : entry.audience === audience))
      .filter((entry) => (needle ? `${entry.name} ${entry.email}`.toLowerCase().includes(needle) : true));
  }, [audience, entries, search]);

  const selectedEntries = entries.filter((entry) => entry.audience !== 'admin' && selected.includes(keyOf(entry)));

  function toggle(entry: MessagingDirectoryEntry) {
    const key = keyOf(entry);
    if (!multiSelect) {
      // A direct thread has exactly two people in it, so picking a second replaces the
      // first rather than silently making a group.
      setSelected([key]);
      return;
    }
    setSelected((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  }

  async function submit() {
    if (!selectedEntries.length) {
      toast.error(isAdding ? 'Choose who to add.' : mode === 'direct' ? 'Choose someone to message.' : 'Choose who to add to the group.');
      return;
    }
    if (!isAdding && mode === 'group' && !title.trim()) {
      toast.error('Give the group a name.');
      return;
    }

    // Errors are reported by the caller, which is the only side that knows whether the
    // failure was a refusal, a conflict, or the network.
    await onSubmit({ mode, entries: selectedEntries, title: title.trim(), body: body.trim() });
  }

  const confirmLabel = isAdding ? 'Add people' : mode === 'direct' ? 'Start conversation' : 'Create group';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-conversation-title"
    >
      <button type="button" className="absolute inset-0" onClick={() => !isBusy && onClose()} aria-label="Close dialog" />
      <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-[#DDE7E1] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#DDE7E1] p-5">
          <div>
            <h2 id="new-conversation-title" className="text-xl font-semibold text-[#263A30]">
              {isAdding ? 'Add people to this group' : 'New conversation'}
            </h2>
            <p className="mt-1 text-sm text-[#789087]">
              {isAdding
                ? 'They will see everything posted from now on.'
                : 'Message one person, or start a named group.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => !isBusy && onClose()}
            className="rounded-lg p-2 text-lg text-[#5C6D5F] hover:bg-[#F4F8F5]"
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {!isAdding ? (
            <div className="flex gap-2" role="radiogroup" aria-label="Conversation type">
              {(['direct', 'group'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={mode === option}
                  onClick={() => {
                    setMode(option);
                    // A group selection narrowed to one person is still a sensible direct
                    // pick; the reverse would leave a group with a single member.
                    if (option === 'direct') setSelected((current) => current.slice(0, 1));
                  }}
                  className={`h-10 flex-1 rounded-lg border text-sm font-semibold transition ${
                    mode === option
                      ? 'border-[#108135] bg-[#EBF4EE] text-[#108135]'
                      : 'border-[#DDE7E1] bg-white text-[#5C6D5F] hover:bg-[#F7FAF8]'
                  }`}
                >
                  {option === 'direct' ? 'One person' : 'Group'}
                </button>
              ))}
            </div>
          ) : null}

          {!isAdding && mode === 'group' ? (
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-medium text-[#1E2E28]">Group name</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={150}
                placeholder="Dad — weekend cover"
                className="h-11 w-full rounded-lg border border-[#DDE7E1] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E]"
              />
            </label>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            {(['all', 'patient', 'caregiver'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAudience(option)}
                className={`h-8 rounded-md border px-3 text-xs font-semibold transition ${
                  audience === option
                    ? 'border-[#108135] bg-[#EBF4EE] text-[#108135]'
                    : 'border-[#DDE7E1] bg-white text-[#5C6D5F] hover:bg-[#F7FAF8]'
                }`}
              >
                {option === 'all' ? 'Everyone' : audienceLabel[option]}
              </button>
            ))}
          </div>

          <label className="relative mt-3 block">
            <span className="sr-only">Search people</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email..."
              className="h-10 w-full rounded-lg border border-[#DDE7E1] bg-white px-3 text-sm text-[#1A2E22] outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E]"
            />
          </label>

          <div className="mt-3 space-y-2">
            {!entries.length ? (
              <p className="rounded-lg border border-dashed border-[#DDE7E1] p-4 text-sm text-[#789087]">
                {isAdding
                  ? 'Everyone available is already in this group.'
                  : 'Nobody to message yet. Invite someone to a care circle first.'}
              </p>
            ) : null}
            {entries.length && !visible.length ? (
              <p className="p-2 text-sm text-[#789087]">No one matches that search.</p>
            ) : null}
            {visible.map((entry) => {
              const key = keyOf(entry);
              const isSelected = selected.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggle(entry)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition ${
                    isSelected ? 'border-[#108135] bg-[#EBF4EE]' : 'border-[#DDE7E1] bg-white hover:bg-[#F4F8F5]'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#263A30]">{entry.name}</span>
                    <span className="block truncate text-xs text-[#789087]">
                      {audienceLabel[entry.audience]} · {entry.email}
                      {entry.isActive ? '' : ' · deactivated'}
                    </span>
                  </span>
                  {isSelected ? <span className="text-sm font-bold text-[#108135]">✓</span> : null}
                </button>
              );
            })}
          </div>

          {!isAdding ? (
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-medium text-[#1E2E28]">
                First message <span className="font-normal text-[#8A9A8D]">(optional)</span>
              </span>
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={4000}
                rows={3}
                placeholder="Say something to open the conversation..."
                className="w-full resize-none rounded-lg border border-[#DDE7E1] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E]"
              />
            </label>
          ) : null}
        </div>

        <div className="flex gap-2 border-t border-[#DDE7E1] p-5">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={isBusy}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[#108135] px-4 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isBusy ? 'Working…' : confirmLabel}
          </button>
          <button
            type="button"
            onClick={() => !isBusy && onClose()}
            disabled={isBusy}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#DDE7E1] bg-white px-4 text-sm font-semibold text-[#315C42] transition hover:bg-[#F7FAF8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
