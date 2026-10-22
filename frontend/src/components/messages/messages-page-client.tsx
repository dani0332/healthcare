'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import {
  useCreateGroupConversationMutation,
  useGetConversationMessagesQuery,
  useGetConversationsQuery,
  useGetMessagingDirectoryQuery,
  useMarkConversationReadMutation,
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
  admin: 'Welluna team',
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
  const { data: documents = [] } = useGetDocumentsQuery(profileId, { skip: !profileId });

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  const [sendMessage, sendState] = useSendMessageMutation();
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
    if (!activeConversationId) return;
    try {
      await sendMessage({ conversationId: activeConversationId, body }).unwrap();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not send that message.'));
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
          <p className="mt-2 text-base text-[#789087]">Chat with your care team and the Welluna team</p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          <span aria-hidden>✎</span> New Message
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
                  Start one with someone in your care circle, or with the Welluna team.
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
              onSend={handleSend}
              formatTime={formatTime}
              formatDate={formatDate}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-[#789087]">
              Select a conversation to view messages.
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <h2 className="text-base font-bold text-[#263A30]">About This Chat</h2>
            {activeConversation?.kind === 'group' ? (
              <>
                <p className="mt-4 text-sm font-semibold text-[#263A30]">{activeConversation.title}</p>
                <ul className="mt-3 space-y-2">
                  {activeConversation.participants.map((participant) => (
                    <li key={participant.participantId} className="flex items-center gap-2 text-sm text-[#5C6D5F]">
                      <Avatar name={participant.name} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[#263A30]">
                          {participant.name}
                          {participant.isYou ? ' (you)' : ''}
                        </span>
                        <span className="block text-xs">{audienceLabel[participant.audience]}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <div className="mt-5 flex items-center gap-3">
                  <Avatar name={other?.name ?? 'Care team'} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-[#263A30]">{other?.name ?? 'Care team'}</p>
                    <p className="mt-1 text-sm text-[#5C6D5F]">{audienceLabel[other?.audience ?? 'caregiver']}</p>
                  </div>
                </div>
                {other?.email ? (
                  <a
                    href={`mailto:${other.email}`}
                    className="mt-5 block truncate text-sm text-[#263A30] hover:text-[#108135]"
                  >
                    ✉ {other.email}
                  </a>
                ) : (
                  <p className="mt-5 text-sm text-[#789087]">Contact details will appear when available.</p>
                )}
              </>
            )}
          </section>

          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <h2 className="text-base font-bold text-[#263A30]">Patient</h2>
            <div className="mt-5 flex items-center gap-3">
              <Avatar name={activeProfile?.fullName ?? 'Patient'} />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-[#263A30]">{activeProfile?.fullName}</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">Care profile</p>
              </div>
            </div>
            {activeProfile ? (
              <Link
                href={profileRoutes.detail(activeProfile.id)}
                className="mt-5 flex h-11 items-center justify-center rounded-lg bg-[#EBF4EE] text-sm font-semibold text-[#108135] transition hover:bg-[#DDEFE4]"
              >
                View Profile
              </Link>
            ) : null}
          </section>

          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <h2 className="text-base font-bold text-[#263A30]">Shared Files</h2>
            {documents.length ? (
              <div className="mt-4 space-y-3">
                {documents.slice(0, 3).map((document) => (
                  <div
                    key={document.id}
                    className="flex items-center gap-3 border-b border-[#EDF2EE] pb-3 last:border-b-0 last:pb-0"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EAF1FB] text-[10px] font-bold text-[#35649A]">
                      DOC
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[#263A30]">{document.name}</span>
                      <span className="block text-[11px] text-[#789087]">{formatDate(document.createdAt)}</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm leading-6 text-[#789087]">No shared files yet.</p>
            )}
            <Link
              href={`${authRoutes.documents}?profileId=${encodeURIComponent(profileId)}`}
              className="mt-5 block text-center text-sm font-semibold text-[#108135] hover:underline"
            >
              View All Files
            </Link>
          </section>
        </aside>
      </section>

      {composerOpen ? (
        <ConversationComposer
          entries={directoryData?.entries ?? []}
          isBusy={startDirectState.isLoading || createGroupState.isLoading}
          onClose={() => setComposerOpen(false)}
          onSubmit={handleCompose}
        />
      ) : null}
    </main>
  );
}
