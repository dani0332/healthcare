'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { profileRoutes } from '@/lib/routes';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import {
  useCreateGroupConversationMutation,
  useGetConversationMessagesQuery,
  useGetConversationsQuery,
  useGetMessagingDirectoryQuery,
  useMarkConversationReadMutation,
  useDeleteMessageMutation,
  useSendMessageMutation,
  useStartDirectConversationMutation,
} from '@/store/api/messagesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { ConversationListItem, MessagingAudience } from '@/types/messaging';
import { Avatar } from './avatar';
import { ConversationComposer, type ComposerSubmission } from './conversation-composer';
import { MessageTranscript } from './message-transcript';

/** How often an open thread re-checks for replies. */
const POLL_MS = 15000;

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

const audienceLabel: Record<MessagingAudience, string> = {
  patient: 'Patient',
  caregiver: 'Caregiver',
  admin: 'Care team',
};

/** What a direct thread's other side is, for the right-hand panel. */
function otherParticipant(conversation: ConversationListItem | null) {
  return conversation?.participants.find((participant) => !participant.isYou) ?? null;
}

export function MessagesPageClient() {
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading: profilesLoading } = useGetProfilesQuery();
  const queryProfileId = searchParams.get('profileId');

  useEffect(() => {
    if (!profiles.length) return;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) {
      dispatch(setActiveProfileId(queryProfileId));
    } else if (!activeProfileId || !profiles.some((profile) => profile.id === activeProfileId)) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () =>
      profiles.find((profile) => profile.id === activeProfileId) ??
      profiles.find((profile) => profile.id === queryProfileId) ??
      profiles[0] ??
      null,
    [activeProfileId, profiles, queryProfileId],
  );
  const profileId = activeProfile?.id ?? '';

  const { data: conversationData, isLoading: conversationsLoading } = useGetConversationsQuery(undefined, {
    // The list carries unread counts, so it refreshes on the same beat as an open thread.
    pollingInterval: POLL_MS,
  });
  const conversations = conversationData?.conversations ?? [];
  const { data: directoryData } = useGetMessagingDirectoryQuery();
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  const [sendMessage, sendState] = useSendMessageMutation();
  const [deleteMessage, deleteState] = useDeleteMessageMutation();
  const [markRead] = useMarkConversationReadMutation();
  const [startDirect, startDirectState] = useStartDirectConversationMutation();
  const [createGroup, createGroupState] = useCreateGroupConversationMutation();

  useEffect(() => {
    if (!conversations.length) return;
    if (!activeConversationId || !conversations.some((conversation) => conversation.id === activeConversationId)) {
      setActiveConversationId(conversations[0].id);
    }
  }, [activeConversationId, conversations]);

  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId) ?? null;

  const { data: transcript, isFetching: transcriptLoading } = useGetConversationMessagesQuery(
    { conversationId: activeConversationId ?? '' },
    { skip: !activeConversationId, pollingInterval: POLL_MS },
  );

  // Opening a thread is reading it. Guarded on the unread count so switching tabs does not
  // fire a write on every poll.
  const markedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeConversationId || !activeConversation) return;
    if (activeConversation.unreadCount === 0) return;
    if (markedRef.current === `${activeConversationId}:${activeConversation.unreadCount}`) return;
    markedRef.current = `${activeConversationId}:${activeConversation.unreadCount}`;
    void markRead(activeConversationId);
  }, [activeConversation, activeConversationId, markRead]);

  const visibleConversations = conversations.filter((conversation) => {
    const needle = search.toLowerCase().trim();
    if (!needle) return true;
    const names = conversation.participants.map((participant) => participant.name).join(' ');
    return `${conversation.title} ${names}`.toLowerCase().includes(needle);
  });

  async function handleSend(body: string) {
    if (!activeConversationId) return null;
    try {
      // Returned so the transcript can offer to take this one back; a send that fails has
      // nothing to undo.
      return await sendMessage({ conversationId: activeConversationId, body }).unwrap();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not send that message.'));
      throw error;
    }
  }

  async function handleDeleteMessage(messageId: string) {
    if (!activeConversationId) return;
    try {
      await deleteMessage({ conversationId: activeConversationId, messageId }).unwrap();
      toast.success('Message deleted.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not delete that message.'));
      throw error;
    }
  }

  async function handleCompose({ mode, entries, title, body }: ComposerSubmission) {
    try {
      const conversation =
        mode === 'direct'
          ? await startDirect({
              participant: { kind: entries[0].kind, id: entries[0].id },
              profileId: profileId || undefined,
              body: body || undefined,
            }).unwrap()
          : await createGroup({
              title,
              participants: entries.map((entry) => ({ kind: entry.kind, id: entry.id })),
              profileId: profileId || undefined,
              body: body || undefined,
            }).unwrap();

      setActiveConversationId(conversation.id);
      setComposerOpen(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not start that conversation.'));
    }
  }

  if (profilesLoading) {
    return (
      <section className="rounded-xl border border-[#DDE7E1] bg-white p-6 text-sm text-[#789087]">
        Loading messages...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-xl border border-[#DDE7E1] bg-white p-6">
        <h1 className="text-2xl font-semibold text-[#1F3328]">Messages</h1>
        <p className="mt-2 text-sm text-[#5C6D5F]">Create a care profile first so you can message your care team.</p>
        <Link
          href={profileRoutes.create}
          className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B722F]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  const other = otherParticipant(activeConversation);

  return (
    <main className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.035em] text-[#20362C] sm:text-[40px]">
            Messages
          </h1>
          <p className="mt-2 text-base text-[#789087]">Chat with your care team</p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z" strokeLinejoin="round" /><path d="m14.5 7.5 2 2" strokeLinecap="round" /></svg>
          New Message
        </button>
      </header>

      <section className="grid min-h-[620px] gap-5 lg:grid-cols-[minmax(235px,0.78fr)_minmax(0,1.9fr)_minmax(235px,0.85fr)]">
        <aside className="flex min-h-[420px] flex-col overflow-hidden rounded-xl border border-[#DDE7E1] bg-white">
          <div className="border-b border-[#DDE7E1] p-4 sm:p-5">
            <h2 className="text-base font-bold text-[#263A30]">Conversations</h2>
            <label className="relative mt-4 block">
              <span className="sr-only">Search conversations</span>
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5C6D5F]" aria-hidden>
                ⌕
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search conversations..."
                className="h-10 w-full rounded-lg border border-[#DDE7E1] bg-white pl-9 pr-3 text-sm text-[#1A2E22] outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E]"
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 divide-y divide-[#EDF2EE] overflow-y-auto">
            {conversationsLoading && !conversations.length ? (
              <p className="p-5 text-sm text-[#789087]">Loading conversations...</p>
            ) : null}
            {!conversationsLoading && !conversations.length ? (
              <div className="p-5">
                <p className="text-sm font-semibold text-[#263A30]">No conversations yet</p>
                <p className="mt-1 text-sm leading-6 text-[#789087]">
                  Start one with someone in your care circle.
                </p>
              </div>
            ) : null}
            {conversations.length && !visibleConversations.length ? (
              <p className="p-5 text-sm text-[#789087]">No conversations match that search.</p>
            ) : null}
            {visibleConversations.map((conversation) => {
              const selected = conversation.id === activeConversation?.id;
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => setActiveConversationId(conversation.id)}
                  className={`flex w-full items-start gap-3 p-4 text-left transition ${selected ? 'bg-[#EBF4EE]' : 'bg-white hover:bg-[#F7FAF8]'}`}
                >
                  <Avatar name={conversation.title} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-[#263A30]">{conversation.title}</span>
                      {conversation.lastMessage ? (
                        <span className="shrink-0 text-[10px] text-[#789087]">
                          {formatTime(conversation.lastMessage.createdAt)}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2 text-xs text-[#5C6D5F]">
                      {conversation.kind === 'group'
                        ? `${conversation.participants.length} people`
                        : (audienceLabel[otherParticipant(conversation)?.audience ?? 'caregiver'] ?? 'Care team')}
                      {conversation.unreadCount > 0 ? (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#108135] px-1.5 text-[10px] font-bold text-white">
                          {conversation.unreadCount}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-3 line-clamp-2 block text-xs leading-5 text-[#263A30]">
                      {conversation.lastMessage
                        ? `${conversation.lastMessage.fromYou ? 'You: ' : ''}${conversation.lastMessage.body}`
                        : 'No messages yet.'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="flex min-h-[620px] flex-col overflow-hidden rounded-xl border border-[#DDE7E1] bg-white">
          {activeConversation ? (
            <MessageTranscript
              conversation={activeConversation}
              messages={transcript?.messages ?? []}
              isLoading={transcriptLoading && !transcript}
              isSending={sendState.isLoading}
              isDeleting={deleteState.isLoading}
              onSend={handleSend}
              onDelete={handleDeleteMessage}
              formatTime={formatTime}
              formatDate={formatDate}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-[#789087]">
              Select a conversation to view messages.
            </div>
          )}
        </section>

      </section>

      {composerOpen ? (
        <ConversationComposer
          entries={(directoryData?.entries ?? []).filter((entry) => entry.audience !== 'admin')}
          isBusy={startDirectState.isLoading || createGroupState.isLoading}
          onClose={() => setComposerOpen(false)}
          onSubmit={handleCompose}
        />
      ) : null}
    </main>
  );
}
