'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChatMessage, ConversationListItem } from '@/types/messaging';
import { Avatar } from './avatar';

/**
 * The open thread: its header, the transcript, and the box you type in.
 *
 * Split out of the page so the scroll handling lives next to the only thing that needs it.
 */
/** How long a just-sent message can be taken back for. */
const UNDO_SECONDS = 10;

export function MessageTranscript({
  conversation,
  messages,
  isLoading,
  isSending,
  isDeleting = false,
  readOnly = false,
  onSend,
  onDelete,
  formatTime,
  formatDate,
}: {
  conversation: ConversationListItem;
  messages: ChatMessage[];
  isLoading: boolean;
  isSending: boolean;
  isDeleting?: boolean;
  /** No composer at all, for a role that may read a thread but not reply in it. */
  readOnly?: boolean;
  /** Resolves with the message that was created, which is what Undo takes back. */
  onSend: (body: string) => Promise<ChatMessage | null>;
  onDelete: (messageId: string) => Promise<void>;
  formatTime: (iso: string) => string;
  formatDate: (iso: string) => string;
}) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages.at(-1)?.id ?? null;

  /**
   * The message that can still be taken back, and how long is left.
   *
   * A short window rather than an indefinite one: once somebody has read it, unsending is a
   * fiction. Ten seconds covers the send you regret the instant it leaves, and every message
   * stays deletable afterwards -- it just no longer pretends it was never sent.
   */
  const [undoable, setUndoable] = useState<{ id: string; secondsLeft: number } | null>(null);
  /** The message awaiting confirmation before it is deleted. */
  const [pendingDelete, setPendingDelete] = useState<ChatMessage | null>(null);

  useEffect(() => {
    if (!undoable) return;
    if (undoable.secondsLeft <= 0) {
      setUndoable(null);
      return;
    }
    const timer = window.setTimeout(
      () => setUndoable((current) => (current ? { ...current, secondsLeft: current.secondsLeft - 1 } : null)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [undoable]);

  // Pinned to the newest message. `useLayoutEffect` so the jump happens before paint —
  // with `useEffect` the thread visibly starts at the top and then snaps down.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [conversation.id, lastMessageId]);

  // Switching threads should not carry an unsent draft into someone else's conversation,
  // nor offer to undo a message sent in the thread just left.
  useEffect(() => {
    setDraft('');
    setUndoable(null);
    setPendingDelete(null);
  }, [conversation.id]);

  const submit = async () => {
    const body = draft.trim();
    if (!body || isSending) return;
    // Cleared only after the send resolves, so a failure leaves the text where the person
    // can try again instead of losing what they wrote.
    try {
      const sent = await onSend(body);
      setDraft('');
      if (sent) setUndoable({ id: sent.id, secondsLeft: UNDO_SECONDS });
    } catch {
      /* The page reports it; the draft stays. */
    }
  };

  const remove = async (messageId: string) => {
    try {
      await onDelete(messageId);
      setPendingDelete(null);
      setUndoable((current) => (current?.id === messageId ? null : current));
    } catch {
      /* The page reports it; the message stays. */
    }
  };

  const other = conversation.participants.find((participant) => !participant.isYou) ?? null;

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-[#DDE7E1] p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={conversation.title} />
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[#263A30]">{conversation.title}</h2>
            <p className="text-sm text-[#263A30]">
              {conversation.kind === 'group'
                ? conversation.participants.map((participant) => (participant.isYou ? 'You' : participant.name)).join(', ')
                : (other?.email ?? 'Care team')}
            </p>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-[#FEFFFE] p-4 sm:p-6">
        {isLoading ? <p className="text-sm text-[#789087]">Loading messages...</p> : null}
        {!isLoading && !messages.length ? (
          <div className="flex h-full min-h-[280px] items-center justify-center text-center">
            <div>
              <p className="text-base font-semibold text-[#263A30]">No messages yet</p>
              <p className="mt-2 max-w-xs text-sm leading-6 text-[#789087]">
                Say something to start this conversation.
              </p>
            </div>
          </div>
        ) : null}
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const showDate = !previous || formatDate(previous.createdAt) !== formatDate(message.createdAt);
          return (
            <div key={message.id}>
              {showDate ? (
                <div className="mb-4 flex items-center gap-3 text-xs text-[#789087]">
                  <span className="h-px flex-1 bg-[#DDE7E1]" />
                  <span>{formatDate(message.createdAt)}</span>
                  <span className="h-px flex-1 bg-[#DDE7E1]" />
                </div>
              ) : null}
              <div className={`flex ${message.fromYou ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-xl border px-4 py-3 text-sm leading-6 ${message.fromYou ? 'border-[#D4E7DA] bg-[#EBF4EE] text-[#263A30]' : 'border-[#DDE7E1] bg-white text-[#263A30]'}`}
                >
                  {/* In a group it matters who is talking; in a two-person thread the side
                      of the bubble already says it. */}
                  {conversation.kind === 'group' && !message.fromYou ? (
                    <p className="mb-1 text-[11px] font-bold text-[#315C42]">{message.senderName}</p>
                  ) : null}
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                  <div className="mt-2 flex items-center justify-end gap-3">
                    {/* Only your own. The server refuses anybody else's, and offering a
                        control that is going to be refused is worse than not offering it. */}
                    {message.fromYou ? (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(message)}
                        disabled={isDeleting}
                        className="text-[10px] font-semibold text-[#789087] transition hover:text-[#9B4336] disabled:opacity-50"
                      >
                        Delete
                      </button>
                    ) : null}
                    <span className="text-[10px] text-[#789087]">{formatTime(message.createdAt)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-message-title"
          onClick={() => setPendingDelete(null)}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#DDE7E1] bg-white p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h2 id="delete-message-title" className="font-display text-lg text-[#1A2E22]">Delete this message?</h2>
            <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
              It will disappear for everyone in this conversation. Anyone who has already read it will have read it.
            </p>
            <p className="mt-3 max-h-24 overflow-y-auto rounded-lg bg-[#F5F8F6] px-3 py-2 text-sm text-[#5C6D5F]">
              {pendingDelete.body}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void remove(pendingDelete.id)}
                className="rounded-md bg-[#9B4336] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete message'}
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-md border border-[#DCE4DE] bg-white px-5 py-2 text-sm font-semibold text-[#5C6D5F]"
              >
                Keep it
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {readOnly ? (
        <div className="border-t border-[#DDE7E1] p-4 text-sm text-[#789087] sm:p-5">
          Your role can read this conversation but not reply in it.
        </div>
      ) : (
      <div className="border-t border-[#DDE7E1] p-4 sm:p-5">
        {undoable ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DDE7E1] bg-[#F5F8F6] px-3 py-2">
            <p className="text-xs text-[#5C6D5F]">Message sent. You can take it back for {undoable.secondsLeft}s.</p>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void remove(undoable.id)}
              className="text-xs font-semibold text-[#9B4336] hover:underline disabled:opacity-50"
            >
              {isDeleting ? 'Undoing…' : 'Undo send'}
            </button>
          </div>
        ) : null}
        <label className="sr-only" htmlFor="message-draft">
          Message
        </label>
        <textarea
          id="message-draft"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          maxLength={4000}
          placeholder="Type a message..."
          rows={3}
          className="min-h-[78px] w-full resize-none rounded-lg border border-[#DDE7E1] bg-white px-4 py-3 text-sm text-[#1A2E22] outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E]"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[#8A9A8D]">Enter sends. Shift + Enter starts a new line.</p>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!draft.trim() || isSending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#108135] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSending ? 'Sending…' : 'Send'}
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><path d="m4 12 16-7-7 16-2.2-6.8L4 12Z" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>
      )}
    </>
  );
}
