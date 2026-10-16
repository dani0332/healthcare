'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { useGetCareFeedQuery } from '@/store/api/careFeedApi';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { CareFeedNote } from '@/types/care-feed';

type Message = { id: string; text: string; createdAt: string; from: 'me' | 'them' };
type Thread = { id: string; name: string; role: string; email?: string; messages: Message[] };

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : (parts[0] ?? '?').slice(0, 2).toUpperCase();
}

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function roleLabel(role: string | null | undefined) {
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Care team';
}

function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass = size === 'lg' ? 'h-14 w-14 text-lg' : size === 'sm' ? 'h-9 w-9 text-xs' : 'h-11 w-11 text-sm';
  return <div className={`flex shrink-0 items-center justify-center rounded-full bg-[#DCEDE2] font-semibold text-[#315C42] ${sizeClass}`} aria-hidden>{initials(name)}</div>;
}

function messageFromNote(note: CareFeedNote, currentUserId: string): Message {
  return { id: note.id, text: note.content, createdAt: note.createdAt, from: note.authorId === currentUserId ? 'me' : 'them' };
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
    () => profiles.find((profile) => profile.id === activeProfileId) ?? profiles.find((profile) => profile.id === queryProfileId) ?? profiles[0] ?? null,
    [activeProfileId, profiles, queryProfileId],
  );
  const profileId = activeProfile?.id ?? '';
  const { data: members = [], isLoading: membersLoading } = useGetCircleMembersQuery(profileId, { skip: !profileId });
  const { data: feed } = useGetCareFeedQuery(profileId, { skip: !profileId });
  const { data: documents = [] } = useGetDocumentsQuery(profileId, { skip: !profileId });
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sentMessages, setSentMessages] = useState<Record<string, Message[]>>({});
  const [showNewMessage, setShowNewMessage] = useState(false);

  const threads = useMemo<Thread[]>(() => {
    const notes = feed?.notes.filter((note) => !note.isDeleted) ?? [];
    const participantMap = new Map<string, { id: string; name: string; role: string; email?: string }>();
    members.forEach((member) => participantMap.set(member.userId ?? member.id, { id: member.userId ?? member.id, name: member.fullName || member.email, role: roleLabel(member.role), email: member.email }));
    notes.forEach((note) => {
      if (!participantMap.has(note.authorId)) participantMap.set(note.authorId, { id: note.authorId, name: note.authorName, role: roleLabel(note.authorRole) });
    });
    const participants = [...participantMap.values()];
    if (!participants.length) participants.push({ id: 'care-team', name: 'Care team', role: 'Care team' });
    return participants.map((participant) => ({
      ...participant,
      messages: notes
        .filter((note) => note.authorId === participant.id || note.authorName === participant.name)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((note) => messageFromNote(note, feed?.currentUserId ?? '')),
    }));
  }, [feed?.currentUserId, feed?.notes, members]);

  useEffect(() => {
    if (threads.length && (!activeThreadId || !threads.some((thread) => thread.id === activeThreadId))) setActiveThreadId(threads[0].id);
  }, [activeThreadId, threads]);

  const visibleThreads = threads.filter((thread) => thread.name.toLowerCase().includes(search.toLowerCase().trim()));
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? threads[0] ?? null;
  const activeMessages = activeThread ? [...activeThread.messages, ...(sentMessages[activeThread.id] ?? [])].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) : [];

  function sendMessage() {
    const text = draft.trim();
    if (!text || !activeThread) return;
    setSentMessages((current) => ({ ...current, [activeThread.id]: [...(current[activeThread.id] ?? []), { id: `local-${Date.now()}`, text, createdAt: new Date().toISOString(), from: 'me' }] }));
    setDraft('');
    toast.success('Message added to this conversation.');
  }

  if (profilesLoading) return <section className="rounded-xl border border-[#DDE7E1] bg-white p-6 text-sm text-[#789087]">Loading messages...</section>;

  if (!profiles.length) {
    return <section className="rounded-xl border border-[#DDE7E1] bg-white p-6"><h1 className="text-2xl font-semibold text-[#1F3328]">Messages</h1><p className="mt-2 text-sm text-[#5C6D5F]">Create a care profile first so you can message your care team.</p><Link href={profileRoutes.create} className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B722F]">Create profile</Link></section>;
  }

  return (
    <main className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div><h1 className="text-[34px] font-semibold leading-tight tracking-[-0.035em] text-[#20362C] sm:text-[40px]">Messages</h1><p className="mt-2 text-base text-[#789087]">Chat with your caregivers and care team</p></div>
        <button type="button" onClick={() => setShowNewMessage(true)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"><span aria-hidden>✎</span> New Message</button>
      </header>

      <section className="grid min-h-[620px] gap-5 lg:grid-cols-[minmax(235px,0.78fr)_minmax(0,1.9fr)_minmax(235px,0.85fr)]">
        <aside className="flex min-h-[420px] flex-col overflow-hidden rounded-xl border border-[#DDE7E1] bg-white">
          <div className="border-b border-[#DDE7E1] p-4 sm:p-5"><h2 className="text-base font-bold text-[#263A30]">Conversations</h2><label className="relative mt-4 block"><span className="sr-only">Search conversations</span><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5C6D5F]" aria-hidden>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations..." className="h-10 w-full rounded-lg border border-[#DDE7E1] bg-white pl-9 pr-3 text-sm text-[#1A2E22] outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E]" /></label></div>
          <div className="min-h-0 flex-1 divide-y divide-[#EDF2EE] overflow-y-auto">
            {membersLoading ? <p className="p-5 text-sm text-[#789087]">Loading conversations...</p> : null}
            {!membersLoading && !visibleThreads.length ? <p className="p-5 text-sm text-[#789087]">No conversations found.</p> : null}
            {visibleThreads.map((thread) => { const message = thread.messages.at(-1); const selected = thread.id === activeThread?.id; return <button key={thread.id} type="button" onClick={() => setActiveThreadId(thread.id)} className={`flex w-full items-start gap-3 p-4 text-left transition ${selected ? 'bg-[#EBF4EE]' : 'bg-white hover:bg-[#F7FAF8]'}`}><Avatar name={thread.name} /><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold text-[#263A30]">{thread.name}</span>{message ? <span className="shrink-0 text-[10px] text-[#789087]">{formatTime(message.createdAt)}</span> : null}</span><span className="mt-0.5 block text-xs text-[#5C6D5F]">{thread.role}</span><span className="mt-3 line-clamp-2 block text-xs leading-5 text-[#263A30]">{message?.text ?? 'Start a conversation with your care team.'}</span></span></button>; })}
          </div>
          <button type="button" onClick={() => toast.info('Archived conversations will appear here.')} className="m-4 inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#DDE7E1] bg-white text-sm font-semibold text-[#263A30] transition hover:bg-[#F7FAF8]"><span aria-hidden>▣</span> View Archived</button>
        </aside>

        <section className="flex min-h-[620px] flex-col overflow-hidden rounded-xl border border-[#DDE7E1] bg-white">
          {activeThread ? <><div className="flex items-center justify-between gap-3 border-b border-[#DDE7E1] p-4 sm:p-5"><div className="flex min-w-0 items-center gap-3"><Avatar name={activeThread.name} /><div className="min-w-0"><h2 className="truncate text-base font-bold text-[#263A30]">{activeThread.name}</h2><p className="text-sm text-[#263A30]">{activeThread.role}</p></div></div><button type="button" onClick={() => toast.info('Conversation actions will be available here.')} className="rounded-lg p-2 text-xl leading-none text-[#263A30] hover:bg-[#F4F8F5]" aria-label="Conversation actions">⋮</button></div><div className="flex items-center gap-3 border-b border-[#DDE7E1] px-4 py-3 sm:px-6"><span className="rounded-md bg-[#EBF4EE] px-3 py-1 text-xs font-semibold text-[#315C42]">Normal</span><div className="h-px flex-1 bg-[#DDE7E1]" /></div><div className="flex-1 space-y-4 overflow-y-auto bg-[#FEFFFE] p-4 sm:p-6">{activeMessages.length ? activeMessages.map((message, index) => { const previous = activeMessages[index - 1]; const showDate = !previous || formatDate(previous.createdAt) !== formatDate(message.createdAt); return <div key={message.id}>{showDate ? <div className="mb-4 flex items-center gap-3 text-xs text-[#789087]"><span className="h-px flex-1 bg-[#DDE7E1]" /><span>{formatDate(message.createdAt)}</span><span className="h-px flex-1 bg-[#DDE7E1]" /></div> : null}<div className={`flex ${message.from === 'me' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[82%] rounded-xl border px-4 py-3 text-sm leading-6 ${message.from === 'me' ? 'border-[#D4E7DA] bg-[#EBF4EE] text-[#263A30]' : 'border-[#DDE7E1] bg-white text-[#263A30]'}`}><p>{message.text}</p><p className="mt-2 text-right text-[10px] text-[#789087]">{formatTime(message.createdAt)}</p></div></div></div>; }) : <div className="flex h-full min-h-[280px] items-center justify-center text-center"><div><p className="text-base font-semibold text-[#263A30]">No messages yet</p><p className="mt-2 max-w-xs text-sm leading-6 text-[#789087]">Start a conversation with {activeThread.name} about this care profile.</p></div></div>}</div><div className="border-t border-[#DDE7E1] p-4 sm:p-5"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Type a message..." rows={3} className="min-h-[78px] w-full resize-none rounded-lg border border-[#DDE7E1] bg-white px-4 py-3 text-sm text-[#1A2E22] outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E]" /><div className="mt-3 flex items-center justify-between gap-3"><div className="flex items-center gap-3 text-xl text-[#789087]"><span aria-hidden>⌕</span><span aria-hidden>☺</span></div><button type="button" onClick={sendMessage} disabled={!draft.trim()} className="inline-flex items-center gap-2 rounded-lg bg-[#108135] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-50">Send <span aria-hidden>➤</span></button></div></div></> : <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-[#789087]">Select a conversation to view messages.</div>}
        </section>

        <aside className="space-y-5">
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5"><h2 className="text-base font-bold text-[#263A30]">About This Chat</h2><div className="mt-5 flex items-center gap-3"><Avatar name={activeThread?.name ?? 'Care team'} size="lg" /><div className="min-w-0"><p className="truncate text-base font-bold text-[#263A30]">{activeThread?.name ?? 'Care team'}</p><p className="mt-1 text-sm text-[#5C6D5F]">{activeThread?.role ?? 'Care team'}</p></div></div><span className="mt-4 inline-flex rounded-md bg-[#EBF4EE] px-3 py-1 text-xs font-semibold text-[#108135]">Online</span>{activeThread?.email ? <a href={`mailto:${activeThread.email}`} className="mt-5 block truncate text-sm text-[#263A30] hover:text-[#108135]">✉ {activeThread.email}</a> : <p className="mt-5 text-sm text-[#789087]">Contact details will appear when available.</p>}</section>
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5"><h2 className="text-base font-bold text-[#263A30]">Patient</h2><div className="mt-5 flex items-center gap-3"><Avatar name={activeProfile?.fullName ?? 'Patient'} /><div className="min-w-0"><p className="truncate text-base font-bold text-[#263A30]">{activeProfile?.fullName}</p><p className="mt-1 text-sm text-[#5C6D5F]">Care profile</p></div></div>{activeProfile ? <Link href={profileRoutes.detail(activeProfile.id)} className="mt-5 flex h-11 items-center justify-center rounded-lg bg-[#EBF4EE] text-sm font-semibold text-[#108135] transition hover:bg-[#DDEFE4]">View Profile</Link> : null}</section>
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5"><h2 className="text-base font-bold text-[#263A30]">Shared Files</h2>{documents.length ? <div className="mt-4 space-y-3">{documents.slice(0, 3).map((document) => <div key={document.id} className="flex items-center gap-3 border-b border-[#EDF2EE] pb-3 last:border-b-0 last:pb-0"><span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EAF1FB] text-[10px] font-bold text-[#35649A]">DOC</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#263A30]">{document.name}</span><span className="block text-[11px] text-[#789087]">{formatDate(document.createdAt)}</span></span></div>)}</div> : <p className="mt-4 text-sm leading-6 text-[#789087]">No shared files yet.</p>}<Link href={`${authRoutes.documents}?profileId=${encodeURIComponent(profileId)}`} className="mt-5 block text-center text-sm font-semibold text-[#108135] hover:underline">View All Files</Link></section>
        </aside>
      </section>

      {showNewMessage ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/35 p-4" role="dialog" aria-modal="true" aria-labelledby="new-message-title"><button type="button" className="absolute inset-0" onClick={() => setShowNewMessage(false)} aria-label="Close new message dialog" /><div className="relative w-full max-w-md rounded-xl border border-[#DDE7E1] bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><h2 id="new-message-title" className="text-xl font-semibold text-[#263A30]">New Message</h2><p className="mt-1 text-sm text-[#789087]">Choose a care team member to start a conversation.</p></div><button type="button" onClick={() => setShowNewMessage(false)} className="rounded-lg p-2 text-lg text-[#5C6D5F] hover:bg-[#F4F8F5]" aria-label="Close dialog">×</button></div><div className="mt-5 space-y-2">{threads.map((thread) => <button key={thread.id} type="button" onClick={() => { setActiveThreadId(thread.id); setShowNewMessage(false); }} className="flex w-full items-center gap-3 rounded-lg border border-[#DDE7E1] p-3 text-left hover:bg-[#F4F8F5]"><Avatar name={thread.name} size="sm" /><span><span className="block text-sm font-semibold text-[#263A30]">{thread.name}</span><span className="block text-xs text-[#789087]">{thread.role}</span></span></button>)}</div></div></div> : null}
    </main>
  );
}
