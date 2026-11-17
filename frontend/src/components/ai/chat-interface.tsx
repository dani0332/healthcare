'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSendAiMessageMutation, type AiChatMessage } from '@/store/api/aiApi';
import { getApiErrorMessage } from '@/lib/api-client';

export type ChatMessage = AiChatMessage & {
  id: string;
  createdAt: number;
};

const SUGGESTIONS = [
  'What are the side effects of [medication]?',
  'When is the next appointment?',
  'Are there any medication interactions I should know about?',
  'What foods should be avoided with current medications?',
];

const FRIENDLY_ERROR = "I'm having trouble responding right now. Please try again.";

function newId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function SendArrowIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2" role="status" aria-label="Welluna AI is typing">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3B6B4E] text-[10px] font-bold tracking-tight text-white" aria-hidden>
        AI
      </div>
      <div className="rounded-2xl rounded-bl-md border border-[#3B6B4E]/20 bg-[#EAF5EF] px-4 py-3 shadow-sm">
        <div className="flex gap-1.5">
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#315C42]/50 [animation-delay:-0.2s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#315C42]/50 [animation-delay:-0.1s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#315C42]/50" />
        </div>
      </div>
    </div>
  );
}

type Props = {
  profileId: string;
  elderName: string;
};

export function ChatInterface({ profileId, elderName }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const [draft, setDraft] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [sendAiMessage, { isLoading }] = useSendAiMessageMutation();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isLoading) return;

      setBannerError(null);
      const userMessage: ChatMessage = {
        id: newId(),
        role: 'user',
        content: text,
        createdAt: Date.now(),
      };

      const history = messagesRef.current.map((message) => ({
        role: message.role,
        content: message.content,
      }));

      setMessages((prev) => [...prev, userMessage]);
      setDraft('');

      try {
        const data = await sendAiMessage({ profileId, message: text, history }).unwrap();
        if (!data.response?.trim()) {
          setBannerError(FRIENDLY_ERROR);
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: 'assistant',
            content: data.response.trim(),
            createdAt: Date.now(),
          },
        ]);
      } catch (error) {
        setBannerError(getApiErrorMessage(error, FRIENDLY_ERROR));
      }
    },
    [isLoading, profileId, sendAiMessage],
  );

  const empty = messages.length === 0 && !isLoading;

  return (
    <div className="flex min-h-[420px] flex-col rounded-2xl border border-[#3B6B4E]/20 bg-linear-to-b from-white to-[#3B6B4E]/[0.04] shadow-sm">
      <div className="max-h-[min(56vh,520px)] flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
        {empty ? (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[#5c6d5f]">
              Ask anything about <span className="font-semibold text-[#2d4a38]">{elderName}</span>
              &apos;s medications, appointments, or day-to-day care. Tap a suggestion to get started.
            </p>
            <ul className="space-y-2">
              {SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isLoading}
                    className="w-full rounded-xl border border-[#3B6B4E]/40 bg-[#EBF4EE] px-4 py-3 text-left text-sm leading-snug text-[#2d4a38] transition hover:border-[#3B6B4E] hover:bg-[#DDEFE4] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {messages.map((message) => (
          <div key={message.id} className={`flex gap-2 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            {message.role === 'assistant' ? (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3B6B4E] text-[10px] font-bold tracking-tight text-white" aria-hidden>
                AI
              </div>
            ) : null}
            <div className={`max-w-[85%] sm:max-w-[78%] ${message.role === 'user' ? 'items-end text-right' : 'items-start text-left'} flex flex-col gap-1`}>
              <div
                className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                  message.role === 'user' ? 'rounded-br-md bg-[#3B6B4E] text-white' : 'rounded-bl-md border border-[#3B6B4E]/15 bg-[#EAF5EF] text-[#1a2e22]'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>
              </div>
              <time className="px-1 text-[11px] text-[#8a9a8d]" dateTime={new Date(message.createdAt).toISOString()}>
                {formatTime(message.createdAt)}
              </time>
            </div>
          </div>
        ))}

        {isLoading ? <TypingIndicator /> : null}

        {bannerError ? (
          <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
            {bannerError}
          </p>
        ) : null}

        <div ref={bottomRef} />
      </div>

      <div className="border-t border-[#3B6B4E]/15 px-4 py-3 sm:px-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage(draft);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask about medications, appointments, care tips..."
            disabled={isLoading}
            className="min-w-0 flex-1 rounded-xl border border-[#3B6B4E]/35 bg-white px-4 py-2.5 text-sm text-[#1a2e22] shadow-inner outline-none ring-[#3B6B4E]/25 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2 disabled:bg-[#f4f7f5]"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={isLoading || !draft.trim()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Send message"
          >
            <SendArrowIcon />
          </button>
        </form>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-[#7d8f82]">
          Welluna AI provides general information only. Always consult a healthcare provider for medical advice.
        </p>
      </div>
    </div>
  );
}
