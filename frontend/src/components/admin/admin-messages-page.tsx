'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useAddAdminConversationParticipantsMutation,
  useCreateAdminGroupConversationMutation,
  useDeleteAdminMessageMutation,
  useGetAdminConversationMessagesQuery,
  useGetAdminConversationsQuery,
  useGetAdminMessagingDirectoryQuery,
  useMarkAdminConversationReadMutation,
  useRemoveAdminConversationParticipantMutation,
  useSendAdminMessageMutation,
  useStartAdminDirectConversationMutation,
} from '@/store/api/adminMessagesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { MessagingAudience } from '@/types/messaging';
import { Avatar } from '../messages/avatar';
import { ConversationComposer, type ComposerSubmission } from '../messages/conversation-composer';
import { MessageTranscript } from '../messages/message-transcript';
import { AdminShell } from './admin-shell';
import { ADMIN_CARD_CLASS, ADMIN_CONTENT_CLASS, ADMIN_PRIMARY_BUTTON_CLASS, ADMIN_SECONDARY_BUTTON_CLASS } from './admin-ui';

const POLL_MS = 15000;

const audienceLabel: Record<MessagingAudience, string> = {
  patient: 'Patient',
  caregiver: 'Caregiver',
  admin: 'Admin',
};

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Messaging from the admin console.
 *
 * It reuses the end-user transcript and composer components rather than reimplementing them:
 * the chrome around a conversation differs between the two surfaces, the conversation itself
 * does not, and two copies of a chat view drift apart the first time one is fixed.
 *
 * This page shows only threads this admin is a participant in. It is not a window onto other
 * people's conversations — the API has no route for that, deliberately.
 */
export function AdminMessagesPageClient() {
  const session = useAppSelector(selectAdminSession);
  const canWrite = Boolean(session?.permissions.includes('messages.write'));

  const { data: conversationData, isLoading } = useGetAdminConversationsQuery(undefined, {
    pollingInterval: POLL_MS,
  });
  const conversations = conversationData?.conversations ?? [];
  const { data: directoryData } = useGetAdminMessagingDirectoryQuery();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);

  const [sendMessage, sendState] = useSendAdminMessageMutation();
  const [deleteMessage, deleteState] = useDeleteAdminMessageMutation();
  const [markRead] = useMarkAdminConversationReadMutation();
  const [startDirect, startState] = useStartAdminDirectConversationMutation();
  const [createGroup, groupState] = useCreateAdminGroupConversationMutation();
  const [addParticipants, addState] = useAddAdminConversationParticipantsMutation();
  const [removeParticipant] = useRemoveAdminConversationParticipantMutation();

  useEffect(() => {
    if (!conversations.length) return;
    if (!activeId || !conversations.some((conversation) => conversation.id === activeId)) {
      setActiveId(conversations[0].id);
    }
  }, [activeId, conversations]);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;

  const { data: transcript, isFetching: transcriptLoading } = useGetAdminConversationMessagesQuery(
    { conversationId: activeId ?? '' },
    { skip: !activeId, pollingInterval: POLL_MS },
  );

  const markedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeId || !active || active.unreadCount === 0) return;
    const key = `${activeId}:${active.unreadCount}`;
    if (markedRef.current === key) return;
    markedRef.current = key;
    void markRead(activeId);
  }, [active, activeId, markRead]);

  const visible = conversations.filter((conversation) => {
    const needle = search.toLowerCase().trim();
    if (!needle) return true;
    const names = conversation.participants.map((participant) => participant.name).join(' ');
    return `${conversation.title} ${names}`.toLowerCase().includes(needle);
  });

  async function handleSend(body: string) {
    if (!activeId) return null;
    try {
      // Returned so the transcript can offer to take this one back; a send that fails has
      // nothing to undo.
      return await sendMessage({ conversationId: activeId, body }).unwrap();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not send that message.'));
      throw error;
    }
  }

  async function handleDeleteMessage(messageId: string) {
    if (!activeId) return;
    try {
      await deleteMessage({ conversationId: activeId, messageId }).unwrap();
      toast.success('Message deleted.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not delete that message.'));
      throw error;
    }
  }

  async function handleCompose({ mode, entries, title, body }: ComposerSubmission) {
    try {
      if (mode === 'direct') {
        const conversation = await startDirect({
          participant: { kind: entries[0].kind, id: entries[0].id },
          body: body || undefined,
        }).unwrap();
        setActiveId(conversation.id);
        setComposerOpen(false);
        toast.success(`Conversation with ${entries[0].name} is open.`);
        return;
      }

      const conversation = await createGroup({
        title,
        participants: entries.map((entry) => ({ kind: entry.kind, id: entry.id })),
        body: body || undefined,
      }).unwrap();
      setActiveId(conversation.id);
      setComposerOpen(false);
      toast.success('Group created.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not start that conversation.'));
    }
  }

  async function handleAddMembers({ entries }: ComposerSubmission) {
    if (!activeId) return;
    try {
      await addParticipants({
        conversationId: activeId,
        participants: entries.map((entry) => ({ kind: entry.kind, id: entry.id })),
      }).unwrap();
      toast.success(entries.length === 1 ? `${entries[0].name} added.` : `${entries.length} people added.`);
      setMembersOpen(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not add those people.'));
    }
  }

  async function handleRemove(participantId: string, name: string) {
    if (!activeId) return;
    try {
      await removeParticipant({ conversationId: activeId, participantId }).unwrap();
      toast.success(`${name} removed from the group.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not remove that person.'));
    }
  }

  return (
    <AdminShell requiredPermission="messages.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Messages
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">
                Conversations you are part of, with caregivers, patients, and other admins.
              </p>
            </div>
            {canWrite ? (
              <button type="button" onClick={() => setComposerOpen(true)} className={ADMIN_PRIMARY_BUTTON_CLASS}>
                New conversation
              </button>
            ) : null}
          </div>

          <div className="grid min-h-[620px] gap-5 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.8fr)]">
            <aside className={`${ADMIN_CARD_CLASS} flex min-h-[420px] flex-col overflow-hidden`}>
              <div className="border-b border-[#E6EDEB] p-4">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search conversations..."
                  className="h-10 w-full rounded-lg border border-[#E6EDEB] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E]"
                />
              </div>
              <div className="min-h-0 flex-1 divide-y divide-[#F0F4F1] overflow-y-auto">
                {isLoading && !conversations.length ? (
                  <p className="p-5 text-sm text-[#5C6D5F]">Loading conversations...</p>
                ) : null}
                {!isLoading && !conversations.length ? (
                  <div className="p-5">
                    <p className="text-sm font-semibold text-[#1A2E22]">No conversations yet</p>
                    <p className="mt-1 text-sm leading-6 text-[#5C6D5F]">
                      {canWrite
                        ? 'Start one with a caregiver, a patient, or another admin.'
                        : 'You will see conversations here once someone includes you in one.'}
                    </p>
                  </div>
                ) : null}
                {visible.map((conversation) => {
                  const selected = conversation.id === active?.id;
                  const other = conversation.participants.find((participant) => !participant.isYou);
                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      onClick={() => setActiveId(conversation.id)}
                      className={`flex w-full items-start gap-3 p-4 text-left transition ${selected ? 'bg-[#F1F8F3]' : 'bg-white hover:bg-[#F8FAF8]'}`}
                    >
                      <Avatar name={conversation.title} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-[#1A2E22]">{conversation.title}</span>
                          {conversation.unreadCount > 0 ? (
                            <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-[#108135] px-1.5 text-[10px] font-bold text-white">
                              {conversation.unreadCount}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-xs text-[#5C6D5F]">
                          {conversation.kind === 'group'
                            ? `Group · ${conversation.participants.length} people`
                            : audienceLabel[other?.audience ?? 'caregiver']}
                        </span>
                        <span className="mt-2 line-clamp-2 block text-xs leading-5 text-[#5C6D5F]">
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

            <section className={`${ADMIN_CARD_CLASS} flex min-h-[620px] flex-col overflow-hidden`}>
              {active ? (
                <>
                  {active.kind === 'group' ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDEB] bg-[#FBFDFC] px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {active.participants.map((participant) => (
                          <span
                            key={participant.participantId}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EDEB] bg-white px-2.5 py-1 text-xs text-[#1A2E22]"
                          >
                            {participant.name}
                            {participant.isYou ? ' (you)' : ''}
                            <span className="text-[#8A9A8D]">{audienceLabel[participant.audience]}</span>
                            {canWrite && !participant.isYou && !participant.isOwner ? (
                              <button
                                type="button"
                                onClick={() => void handleRemove(participant.participantId, participant.name)}
                                className="ml-0.5 text-[#D91C1C] hover:underline"
                                aria-label={`Remove ${participant.name} from the group`}
                              >
                                ×
                              </button>
                            ) : null}
                          </span>
                        ))}
                      </div>
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => setMembersOpen(true)}
                          className={`${ADMIN_SECONDARY_BUTTON_CLASS} h-9 px-3 text-xs`}
                        >
                          Add people
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  <MessageTranscript
                    conversation={active}
                    messages={transcript?.messages ?? []}
                    isLoading={transcriptLoading && !transcript}
                    isSending={sendState.isLoading}
                    isDeleting={deleteState.isLoading}
                    readOnly={!canWrite}
                    onSend={handleSend}
                    onDelete={handleDeleteMessage}
                    formatTime={formatTime}
                    formatDate={formatDate}
                  />
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-[#5C6D5F]">
                  Select a conversation to read it.
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {composerOpen ? (
        <ConversationComposer
          entries={directoryData?.entries ?? []}
          isBusy={startState.isLoading || groupState.isLoading}
          onClose={() => setComposerOpen(false)}
          onSubmit={handleCompose}
        />
      ) : null}

      {membersOpen && active ? (
        <ConversationComposer
          entries={(directoryData?.entries ?? []).filter(
            (entry) =>
              !active.participants.some(
                (participant) => participant.kind === entry.kind && participant.id === entry.id,
              ),
          )}
          isBusy={addState.isLoading}
          // Adding to an existing group is not a choice between a group and a direct
          // thread, so the type switch, the name field, and the first message are all gone.
          variant="add"
          onClose={() => setMembersOpen(false)}
          onSubmit={handleAddMembers}
        />
      ) : null}
    </AdminShell>
  );
}
