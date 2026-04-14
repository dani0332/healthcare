"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
};

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

const SUGGESTIONS = [
  "What are the side effects of [medication]?",
  "When is the next appointment?",
  "Are there any medication interactions I should know about?",
  "What foods should be avoided with current medications?",
];

const FRIENDLY_ERROR =
  "I'm having trouble responding right now. Please try again.";

function SendArrowIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2" role="status" aria-label="KinCare AI is typing">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A] text-[10px] font-bold tracking-tight text-white"
        aria-hidden
      >
        AI
      </div>
      <div className="rounded-2xl rounded-bl-md border border-[#7BAE8A]/20 bg-[#EAF5EF] px-4 py-3 shadow-sm">
        <div className="flex gap-1.5">
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#45785A]/50 [animation-delay:-0.2s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#45785A]/50 [animation-delay:-0.1s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-[#45785A]/50" />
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

  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading, scrollToBottom]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || loading) return;

      setBannerError(null);
      const userMessage: ChatMessage = {
        id: newId(),
        role: "user",
        content: text,
        createdAt: Date.now(),
      };

      const historyPayload = messagesRef.current.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, userMessage]);
      setDraft("");
      setLoading(true);

      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            profileId,
            message: text,
            history: historyPayload,
          }),
        });

        const data = (await res.json()) as { response?: string; error?: string };

        if (!res.ok || data.error) {
          setBannerError(
            typeof data.error === "string" && data.error.trim()
              ? data.error.trim()
              : FRIENDLY_ERROR,
          );
          return;
        }

        if (!data.response?.trim()) {
          setBannerError(FRIENDLY_ERROR);
          return;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: "assistant",
            content: data.response!.trim(),
            createdAt: Date.now(),
          },
        ]);
      } catch {
        setBannerError(FRIENDLY_ERROR);
      } finally {
        setLoading(false);
      }
    },
    [loading, profileId],
  );

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(draft);
  };

  const empty = messages.length === 0 && !loading;

  return (
    <div className="flex min-h-[420px] flex-col rounded-2xl border border-[#7BAE8A]/20 bg-linear-to-b from-white to-[#7BAE8A]/[0.04] shadow-sm">
      <div
        ref={scrollRef}
        className="max-h-[min(56vh,520px)] flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5"
      >
        {empty && (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[#5c6d5f]">
              Ask anything about <span className="font-semibold text-[#2d4a38]">{elderName}</span>
              &apos;s medications, appointments, or day-to-day care. Tap a suggestion to get started.
            </p>
            <ul className="space-y-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => void sendMessage(s)}
                    disabled={loading}
                    className="w-full rounded-xl border border-[#A89CC8]/40 bg-[#A89CC8]/12 px-4 py-3 text-left text-sm leading-snug text-[#3d3550] transition hover:border-[#A89CC8]/60 hover:bg-[#A89CC8]/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}
          >
            {m.role === "assistant" && (
              <div
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A] text-[10px] font-bold tracking-tight text-white"
                aria-hidden
              >
                AI
              </div>
            )}
            <div
              className={`max-w-[85%] sm:max-w-[78%] ${
                m.role === "user" ? "items-end text-right" : "items-start text-left"
              } flex flex-col gap-1`}
            >
              <div
                className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                  m.role === "user"
                    ? "rounded-br-md bg-[#F2A97E] text-[#1a2e22]"
                    : "rounded-bl-md border border-[#7BAE8A]/15 bg-[#EAF5EF] text-[#1a2e22]"
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
              <time
                className="px-1 text-[11px] text-[#8a9a8d]"
                dateTime={new Date(m.createdAt).toISOString()}
              >
                {formatTime(m.createdAt)}
              </time>
            </div>
          </div>
        ))}

        {loading && <TypingIndicator />}

        {bannerError && (
          <p
            className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
            role="alert"
          >
            {bannerError}
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="border-t border-[#7BAE8A]/15 px-4 py-3 sm:px-5">
        <form onSubmit={onSubmit} className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about medications, appointments, care tips..."
            disabled={loading}
            className="min-w-0 flex-1 rounded-xl border border-[#7BAE8A]/35 bg-white px-4 py-2.5 text-sm text-[#1a2e22] shadow-inner outline-none ring-[#7BAE8A]/25 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2 disabled:bg-[#f4f7f5]"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={loading || !draft.trim()}
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#7BAE8A] px-4 py-2.5 text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Send message"
          >
            <SendArrowIcon />
          </button>
        </form>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-[#7d8f82]">
          KinCare AI provides general information only. Always consult a healthcare provider for
          medical advice.
        </p>
      </div>
    </div>
  );
}
