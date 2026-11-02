'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChatMessage, ConversationListItem } from '@/types/messaging';
import { Avatar } from './avatar';

/**
 * The open thread: its header, the transcript, and the box you type in.
 *
 * Split out of the page so the scroll handling lives next to the only thing that needs it.
 */
export function MessageTranscript({
  conversation,
  messages,
  isLoading,
  isSending,
  readOnly = false,
  onSend,
  formatTime,
  formatDate,
}: {
  conversation: ConversationListItem;
  messages: ChatMessage[];
  isLoading: boolean;
  isSending: boolean;
  /** No composer at all, for a role that may read a thread but not reply in it. */
  readOnly?: boolean;
  onSend: (body: string) => Promise<void>;
  formatTime: (iso: string) => string;
  formatDate: (iso: string) => string;
}) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages.at(-1)?.id ?? null;

  // Pinned to the newest message. `useLayoutEffect` so the jump happens before paint —
  // with `useEffect` the thread visibly starts at the top and then snaps down.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [conversation.id, lastMessageId]);

  // Switching threads should not carry an unsent draft into someone else's conversation.
  useEffect(() => {
    setDraft('');
  }, [conversation.id]);

  const submit = async () => {
    const body = draft.trim();
    if (!body || isSending) return;
    // Cleared only after the send resolves, so a failure leaves the text where the person
    // can try again instead of losing what they wrote.
    try {
      await onSend(body);
      setDraft('');
    } catch {
      /* The page reports it; the draft stays. */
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
                  <p className="mt-2 text-right text-[10px] text-[#789087]">{formatTime(message.createdAt)}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {readOnly ? (
        <div className="border-t border-[#DDE7E1] p-4 text-sm text-[#789087] sm:p-5">
          Your role can read this conversation but not reply in it.
        </div>
      ) : (
      <div className="border-t border-[#DDE7E1] p-4 sm:p-5">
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
