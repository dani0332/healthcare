'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { io } from 'socket.io-client';
import { getApiErrorMessage } from '@/lib/api-client';
import { careFeedRoutes, profileRoutes } from '@/lib/routes';
import {
  useCreateCareFeedNoteMutation,
  useDeleteCareFeedNoteMutation,
  useGetCareFeedQuery,
  useModerateWellWishMutation,
  useTogglePinnedCareFeedNoteMutation,
  useUpdateCareFeedNoteMutation,
  useUpdateCareFeedSettingsMutation,
} from '@/store/api/careFeedApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { CareFeedNote } from '@/types/care-feed';

type ThreadNode = CareFeedNote & { children: ThreadNode[]; parentName?: string | null };

function careFeedSocketUrl() {
  const configured = process.env.NEXT_PUBLIC_SOCKET_URL?.trim() || process.env.NEXT_PUBLIC_API_URL?.trim();
  return configured ? configured.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '') : window.location.origin;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] ?? '?').slice(0, 2).toUpperCase();
}

function relativeTime(iso: string) {
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return 'Recently';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function roleBadge(role: string | null) {
  const key = (role ?? '').toLowerCase();
  if (key === 'admin') return 'bg-[#EBF4EE] text-[#4A7A5C]';
  if (key === 'caregiver') return 'bg-[#FDF3EC] text-[#C47A3A]';
  if (key === 'editor') return 'bg-[#EDF2FB] text-[#46607A]';
  return 'bg-[#F3EEE8] text-[#5C6D5F]';
}

function threadify(flat: CareFeedNote[]) {
  const map = new Map<string, ThreadNode>();
  flat.forEach((note) => map.set(note.id, { ...note, children: [], parentName: null }));
  const roots: ThreadNode[] = [];

  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      const parent = map.get(node.parentId)!;
      node.parentName = parent.authorName;
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function sortTree(nodes: ThreadNode[]): ThreadNode[] {
  return [...nodes]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((node) => ({ ...node, children: sortTree(node.children) }));
}

function buildNodeByIdMap(roots: ThreadNode[]) {
  const map = new Map<string, ThreadNode>();

  function walk(node: ThreadNode) {
    map.set(node.id, node);
    node.children.forEach(walk);
  }

  roots.forEach(walk);
  return map;
}

function buildDepthByIdMap(roots: ThreadNode[]) {
  const map = new Map<string, number>();

  function walk(node: ThreadNode, depth: number) {
    map.set(node.id, depth);
    node.children.forEach((child) => walk(child, depth + 1));
  }

  roots.forEach((root) => walk(root, 0));
  return map;
}

type ThreadedPostProps = {
  node: ThreadNode;
  depth: number;
  currentUserId: string;
  isAdmin: boolean;
  canEdit: boolean;
  replyingTo: string | null;
  setReplyingTo: (value: string | null) => void;
  onDelete: (noteId: string) => Promise<void>;
  onEdit: (noteId: string, content: string) => Promise<void>;
  onPin: (noteId: string) => Promise<void>;
  onReplySubmit: (parentId: string, content: string) => Promise<void>;
  isNew: boolean;
};

function ThreadedPost({
  node,
  depth,
  currentUserId,
  isAdmin,
  canEdit,
  replyingTo,
  setReplyingTo,
  onDelete,
  onEdit,
  onPin,
  onReplySubmit,
  isNew,
}: ThreadedPostProps) {
  const [showReplies, setShowReplies] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editText, setEditText] = useState(node.content);
  const [editPending, setEditPending] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyPending, setReplyPending] = useState(false);
  const replyRef = useRef<HTMLTextAreaElement | null>(null);
  const visualDepth = Math.min(depth, 3);
  const hasReplies = node.children.length > 0;

  useEffect(() => {
    if (replyingTo === node.id) {
      replyRef.current?.focus();
    }
  }, [replyingTo, node.id]);

  return (
    <div className={visualDepth > 0 ? 'ml-4 border-l border-[#E8E0D8] pl-4' : ''}>
      <article className="rounded-xl border border-[#E8E0D8] bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
            {initials(node.authorName ?? 'Care')}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-[#1A2E22]">{node.authorName ?? 'Care Circle'}</p>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${roleBadge(node.authorRole)}`}>
                {node.authorRole ?? 'family'}
              </span>
              <span className="text-xs text-[#8A9A8D]">{relativeTime(node.createdAt)}</span>
              {isNew ? <span className="h-2 w-2 rounded-full bg-[#7BAE8A]" aria-hidden /> : null}
              {node.isPinned ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[10px] font-semibold text-[#4A7A5C]">
                  <span aria-hidden>Pin</span> Pinned
                </span>
              ) : null}
            </div>
            <p className={`mt-2 text-sm leading-relaxed ${node.isDeleted ? 'italic text-[#5C6D5F]/50' : 'text-[#1A2E22]'}`}>
              {depth > 3 && node.parentName ? `Replying to ${node.parentName}: ` : ''}
              {node.content}
            </p>
            {node.updatedAt && node.updatedAt !== node.createdAt && !node.isDeleted ? (
              <p className="mt-0.5 text-[10px] text-[#8A9A8D]">edited</p>
            ) : null}

            {!node.isDeleted && canEdit ? (
              <div className="mt-3 flex items-center gap-3 text-sm text-[#5C6D5F]">
                <button type="button" onClick={() => setReplyingTo(node.id)} className="hover:text-[#1A2E22]">
                  Reply
                </button>
                {isAdmin ? (
                  <button type="button" onClick={() => void onPin(node.id)} className="hover:text-[#1A2E22]">
                    {node.isPinned ? 'Unpin' : 'Pin'}
                  </button>
                ) : null}
                {node.authorId === currentUserId ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditText(node.content);
                        setIsEditing(true);
                        setEditError(null);
                      }}
                      className="hover:text-[#1A2E22]"
                    >
                      Edit
                    </button>
                    {confirmingDelete ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-xs text-[#A32D2D]">Delete this post?</span>
                        <button
                          type="button"
                          onClick={async () => {
                            setConfirmingDelete(false);
                            await onDelete(node.id);
                          }}
                          className="text-xs font-semibold text-[#A32D2D] hover:underline"
                        >
                          Yes, delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(false)}
                          className="text-xs text-[#5C6D5F] hover:text-[#1A2E22]"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button type="button" onClick={() => setConfirmingDelete(true)} className="hover:text-[#1A2E22]">
                        Delete
                      </button>
                    )}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {canEdit && replyingTo === node.id ? (
          <div className="mt-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
            <textarea
              ref={replyRef}
              value={replyText}
              onChange={(event) => setReplyText(event.target.value)}
              placeholder="Write a reply..."
              className="min-h-[80px] w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!replyText.trim()) return;
                  setReplyPending(true);
                  await onReplySubmit(node.id, replyText.trim());
                  setReplyPending(false);
                  setReplyText('');
                  setReplyingTo(null);
                }}
                className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#4A7A5C] disabled:opacity-60"
                disabled={replyPending}
              >
                {replyPending ? 'Posting...' : 'Post'}
              </button>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-sm text-[#5C6D5F] hover:text-[#1A2E22]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {isEditing ? (
          <div className="mt-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
            <textarea
              value={editText}
              onChange={(event) => setEditText(event.target.value)}
              className="min-h-[80px] w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
              disabled={editPending}
            />
            <div className="mt-1 flex items-center justify-between">
              <span className={`text-xs ${editText.length > 900 ? 'text-[#A32D2D]' : 'text-[#8A9A8D]'}`}>
                {editText.length}/1000
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-sm text-[#5C6D5F] hover:text-[#1A2E22]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={editPending || !editText.trim() || editText.trim() === node.content}
                  onClick={async () => {
                    try {
                      setEditPending(true);
                      await onEdit(node.id, editText.trim());
                      setEditError(null);
                      setIsEditing(false);
                    } catch (error) {
                      setEditError(error instanceof Error ? error.message : 'Could not save your edit.');
                    } finally {
                      setEditPending(false);
                    }
                  }}
                  className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#4A7A5C] disabled:opacity-60"
                >
                  {editPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
            {editError ? <p className="mt-1 text-xs text-[#A32D2D]">{editError}</p> : null}
          </div>
        ) : null}
      </article>

      {hasReplies ? (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowReplies((value) => !value)}
            className="text-sm text-[#5C6D5F] hover:text-[#1A2E22]"
          >
            {showReplies ? 'Hide replies' : `Show ${node.children.length} repl${node.children.length === 1 ? 'y' : 'ies'}`}
          </button>
          {showReplies ? (
            <div className="mt-2 space-y-2">
              {node.children.map((child) => (
                <ThreadedPost
                  key={child.id}
                  node={child}
                  depth={depth + 1}
                  currentUserId={currentUserId}
                  isAdmin={isAdmin}
                  canEdit={canEdit}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  onDelete={onDelete}
                  onEdit={onEdit}
                  onPin={onPin}
                  onReplySubmit={onReplySubmit}
                  isNew={isNew}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function CareFeedPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();
  const queryProfileId = searchParams.get('profileId');
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const composerSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [composer, setComposer] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [composerSuccess, setComposerSuccess] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastVisit, setLastVisit] = useState<number>(0);

  useEffect(() => {
    if (!profiles.length) return;

    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId) && queryProfileId !== activeProfileId) {
      dispatch(setActiveProfileId(queryProfileId));
      return;
    }

    if (!activeProfileId && profiles[0]) {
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

  const {
    data: feed,
    isFetching,
    isError,
    refetch,
  } = useGetCareFeedQuery(activeProfile?.id ?? '', {
    skip: !activeProfile?.id,
    pollingInterval: 30000,
  });

  const [createNote, { isLoading: isPosting }] = useCreateCareFeedNoteMutation();
  const [updateNote] = useUpdateCareFeedNoteMutation();
  const [deleteNote] = useDeleteCareFeedNoteMutation();
  const [togglePin] = useTogglePinnedCareFeedNoteMutation();
  const [updateSettings, { isLoading: isUpdatingSettings }] = useUpdateCareFeedSettingsMutation();
  const [moderateWish] = useModerateWellWishMutation();

  useEffect(() => {
    const profileId = activeProfile?.id;
    if (!profileId) return;

    const socket = io(`${careFeedSocketUrl()}/care-circle`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
    const refreshFeed = () => void refetch();

    socket.on('connect', () => socket.emit('joinProfile', { profileId }));
    socket.on('messageReceived', refreshFeed);
    socket.on('messageUpdated', refreshFeed);
    socket.on('messageDeleted', refreshFeed);

    return () => {
      socket.emit('leaveProfile', { profileId });
      socket.off('messageReceived', refreshFeed);
      socket.off('messageUpdated', refreshFeed);
      socket.off('messageDeleted', refreshFeed);
      socket.disconnect();
    };
  }, [activeProfile?.id, refetch]);

  useEffect(() => {
    const previousVisit = Number(window.localStorage.getItem('wellunacare_care_feed_last_visit') ?? '0');
    setLastVisit(previousVisit);
    window.localStorage.setItem('wellunacare_care_feed_last_visit', String(Date.now()));
  }, [activeProfile?.id]);

  useEffect(() => {
    return () => {
      if (composerSuccessTimerRef.current) {
        clearTimeout(composerSuccessTimerRef.current);
      }
    };
  }, []);

  const notes = feed?.notes ?? [];
  const roots = useMemo(() => sortTree(threadify(notes)), [notes]);
  const pinned = useMemo(() => notes.filter((note) => note.isPinned && !note.isDeleted), [notes]);
  const nonPinnedRoots = useMemo(() => roots.filter((root) => !root.isPinned), [roots]);
  const nodeByIdMap = useMemo(() => buildNodeByIdMap(roots), [roots]);
  const depthByIdMap = useMemo(() => buildDepthByIdMap(roots), [roots]);
  const canEditFeed = Boolean(feed?.canEdit);

  function handleSelectProfile(profileId: string) {
    dispatch(setActiveProfileId(profileId));
    router.replace(`${careFeedRoutes.list}?profileId=${encodeURIComponent(profileId)}`, { scroll: false });
  }

  async function handleCreate(content: string, parentId?: string) {
    try {
      await createNote({
        profileId: activeProfile?.id ?? '',
        content,
        parentId,
      }).unwrap();

      setComposerError(null);
      setComposerSuccess('Posted to your Care Feed');
      if (composerSuccessTimerRef.current) {
        clearTimeout(composerSuccessTimerRef.current);
      }
      composerSuccessTimerRef.current = setTimeout(() => setComposerSuccess(null), 3000);
    } catch (error) {
      const nextMessage = getApiErrorMessage(error, 'We could not post this update.');
      setComposerError(nextMessage);
      setComposerSuccess(null);
      toast.error(nextMessage);
      throw new Error(nextMessage);
    }
  }

  async function handleDelete(noteId: string) {
    try {
      await deleteNote({ noteId, profileId: activeProfile?.id ?? '' }).unwrap();
      toast.success('Post removed.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not delete that post.'));
    }
  }

  async function handleEdit(noteId: string, content: string) {
    await updateNote({
      noteId,
      profileId: activeProfile?.id ?? '',
      data: { content },
    }).unwrap().catch((error) => {
      const nextMessage = getApiErrorMessage(error, 'Could not save your edit.');
      toast.error(nextMessage);
      throw new Error(nextMessage);
    });

    toast.success('Post updated.');
  }

  async function handlePin(noteId: string) {
    try {
      await togglePin({ noteId, profileId: activeProfile?.id ?? '' }).unwrap();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update that pin status.'));
    }
  }

  async function handleToggleWishes() {
    try {
      await updateSettings({
        profileId: activeProfile?.id ?? '',
        data: { wellWishesEnabled: !feed?.settings.wellWishesEnabled },
      }).unwrap();
      toast.success('Feed settings updated.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update feed settings.'));
    }
  }

  async function handleModerateWish(wishId: string, action: 'approved' | 'rejected') {
    try {
      await moderateWish({
        wishId,
        profileId: activeProfile?.id ?? '',
        action,
      }).unwrap();
      toast.success(action === 'approved' ? 'Well wish approved.' : 'Well wish rejected.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update that well wish.'));
    }
  }

  if (isProfilesLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading profiles...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">
          No profile selected yet
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
          Create a care profile first so your care circle can start sharing updates in one place.
        </p>
        <Link
          href={profileRoutes.create}
          className="mt-5 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
        <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          {feed?.title ?? 'Care Feed'}
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Share updates and observations so everyone supporting this profile stays in sync.
        </p>

        {profiles.length > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfile?.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile.id)}
                  className={[
                    'rounded-full border px-4 py-2 text-sm font-semibold transition',
                    isActive
                      ? 'border-[#7BAE8A] bg-[#EBF4EE] text-[#2d6a4f]'
                      : 'border-[#e8e0d8] bg-white text-[#5c6d5f] hover:bg-[#faf7f3]',
                  ].join(' ')}
                >
                  {profile.fullName}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      <div className="relative">
        <section className="rounded-[1.75rem] border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">Care Feed</h3>
              <p className="mt-1 text-sm text-[#5C6D5F]">Coordinate updates with your care circle in one threaded feed.</p>
            </div>
            {feed?.isAdmin ? (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-full border border-[#E8E0D8] bg-white p-2 text-[#5C6D5F] transition hover:text-[#1A2E22]"
                aria-label="Open care feed settings"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ) : null}
          </div>

          {pinned.length > 0 ? (
            <section className="mb-5 rounded-xl border border-[#7BAE8A]/25 bg-[#EBF4EE] p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#4A7A5C]">Pinned</p>
              <div className="space-y-3">
                {[...pinned]
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((note) => {
                    const node = nodeByIdMap.get(note.id);
                    if (!node) return null;
                    const depth = depthByIdMap.get(note.id) ?? 0;
                    return (
                      <ThreadedPost
                        key={note.id}
                        node={node}
                        depth={depth}
                        currentUserId={feed?.currentUserId ?? ''}
                        isAdmin={Boolean(feed?.isAdmin)}
                        canEdit={canEditFeed}
                        replyingTo={replyingTo}
                        setReplyingTo={setReplyingTo}
                        onDelete={handleDelete}
                        onEdit={handleEdit}
                        onPin={handlePin}
                        onReplySubmit={async (parentId, content) => {
                          await handleCreate(content, parentId);
                        }}
                        isNew={new Date(node.createdAt).getTime() > lastVisit}
                      />
                    );
                  })}
              </div>
            </section>
          ) : null}

          {canEditFeed ? (
            <section className="mb-6 rounded-xl border border-[#E8E0D8] bg-white p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
                  {initials(feed?.currentUserName ?? 'Care')}
                </div>
                <div className="min-w-0 flex-1">
                  <textarea
                    ref={composerRef}
                    value={composer}
                    onChange={(event) => setComposer(event.target.value)}
                    placeholder="Share an update with your care circle..."
                    className="min-h-[100px] w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <span className={`text-xs ${composer.length > 900 ? 'text-[#A32D2D]' : 'text-[#8A9A8D]'}`}>
                      {composer.length > 0 ? `${composer.length}/1000` : ''}
                    </span>
                    <button
                      type="button"
                      disabled={isPosting || !composer.trim()}
                      onClick={async () => {
                        await handleCreate(composer.trim());
                        setComposer('');
                      }}
                      className="rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C] disabled:opacity-60"
                    >
                      {isPosting ? 'Posting...' : 'Post'}
                    </button>
                  </div>
                  {composerSuccess ? (
                    <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#EBF4EE] px-3 py-2 text-sm text-[#4A7A5C]">
                      {composerSuccess}
                    </p>
                  ) : null}
                  {!composerSuccess && composerError ? <p className="mt-2 text-sm text-red-500">{composerError}</p> : null}
                </div>
              </div>
            </section>
          ) : (
            <section className="mb-6 rounded-xl border border-[#E8E0D8] bg-[#F8F4EF] px-4 py-3 text-sm text-[#5C6D5F]">
              You have view-only access to this care feed.
            </section>
          )}

          <section className="space-y-3">
            {isError ? (
              <div className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-4 text-center">
                <p className="text-sm text-[#7a3d32]">We could not load the Care Feed. Please refresh and try again.</p>
              </div>
            ) : isFetching && !feed ? (
              <div className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-4 text-center">
                <p className="text-sm text-[#5C6D5F]">Loading Care Feed...</p>
              </div>
            ) : pinned.length === 0 && nonPinnedRoots.length === 0 ? (
              <div className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-4 text-center">
                <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">No posts yet</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#5C6D5F]">
                  {feed?.isSelf
                    ? "This is where your care circle shares updates. Post your first update to get the conversation started."
                    : `This is where your circle shares updates about ${feed?.firstName ?? 'your loved one'}'s care. Be the first to post.`}
                </p>
                {canEditFeed ? (
                  <button
                    type="button"
                    onClick={() => composerRef.current?.focus()}
                    className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
                  >
                    Post first update
                  </button>
                ) : null}
              </div>
            ) : (
              nonPinnedRoots.map((node) => (
                <ThreadedPost
                  key={node.id}
                  node={node}
                  depth={0}
                  currentUserId={feed?.currentUserId ?? ''}
                  isAdmin={Boolean(feed?.isAdmin)}
                  canEdit={canEditFeed}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                  onPin={handlePin}
                  onReplySubmit={async (parentId, content) => {
                    await handleCreate(content, parentId);
                  }}
                  isNew={new Date(node.createdAt).getTime() > lastVisit}
                />
              ))
            )}
          </section>
        </section>

        {feed?.isAdmin ? (
          <div
            className={`fixed inset-y-0 right-0 z-50 w-full max-w-md border-l border-[#E8E0D8] bg-white shadow-xl transition-transform duration-300 ${settingsOpen ? 'translate-x-0' : 'translate-x-full'}`}
          >
            <div className="flex items-center justify-between border-b border-[#E8E0D8] px-5 py-4">
              <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Feed Settings</h3>
              <button type="button" onClick={() => setSettingsOpen(false)} className="text-sm text-[#5C6D5F] hover:text-[#1A2E22]">
                Close
              </button>
            </div>
            <div className="space-y-5 p-5">
              <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-[#1A2E22]">Well-Wishes Page</p>
                  <button
                    type="button"
                    onClick={() => void handleToggleWishes()}
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${feed.settings.wellWishesEnabled ? 'bg-[#7BAE8A] text-white' : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'}`}
                    disabled={isUpdatingSettings}
                  >
                    {feed.settings.wellWishesEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
                {feed.settings.wellWishesEnabled && feed.settings.shareUrl ? (
                  <div className="mt-3 rounded-lg border border-[#E8E0D8] bg-white p-3">
                    <p className="text-xs text-[#8A9A8D]">Shareable URL</p>
                    <p className="mt-1 break-all text-sm text-[#1A2E22]">{feed.settings.shareUrl}</p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(feed.settings.shareUrl ?? '');
                        toast.success('Share link copied.');
                      }}
                      className="mt-2 rounded-lg border border-[#E8E0D8] px-3 py-1 text-sm text-[#5C6D5F] hover:text-[#1A2E22]"
                    >
                      Copy
                    </button>
                  </div>
                ) : null}
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-[#1A2E22]">
                  Pending well-wishes{' '}
                  <span className="rounded-full bg-[#fdf4f2] px-2 py-0.5 text-xs text-[#9b4336]">{feed.pendingWishes.length}</span>
                </p>
                <div className="space-y-2">
                  {feed.pendingWishes.map((wish) => (
                    <article key={wish.id} className="rounded-xl border border-[#E8E0D8] bg-white p-3">
                      <p className="text-sm font-medium text-[#1A2E22]">{wish.senderName}</p>
                      {wish.senderEmail ? <p className="text-xs text-[#8A9A8D]">{wish.senderEmail}</p> : null}
                      <p className="mt-2 text-sm text-[#5C6D5F]">{wish.message}</p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleModerateWish(wish.id, 'approved')}
                          className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModerateWish(wish.id, 'rejected')}
                          className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-sm text-[#5C6D5F] hover:text-[#1A2E22]"
                        >
                          Reject
                        </button>
                      </div>
                    </article>
                  ))}
                  {feed.pendingWishes.length === 0 ? <p className="text-sm text-[#8A9A8D]">No pending submissions.</p> : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <p className="text-center text-sm text-[#5c6d5f]">
        <Link href="/dashboard" className="font-medium text-[#45785A] underline-offset-2 hover:underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
