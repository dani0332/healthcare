'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import {
  createNote,
  deleteNote,
  editNote,
  getNotes,
  pinNote,
  type FeedNote,
} from '@/app/actions/care-feed'
import {
  getWellWishes,
  moderateWellWish,
  toggleWellWishesPage,
} from '@/app/actions/well-wishes'

type PendingWish = {
  id: string
  sender_name: string
  sender_email: string | null
  message: string
  created_at: string
}

type Props = {
  profileId: string
  currentUserId: string
  currentUserName: string
  currentUserRole: string | null
  isAdmin: boolean
  initialNotes: FeedNote[]
  initialWellWishesEnabled: boolean
  initialPublicSlug: string | null
  initialPendingWishes: PendingWish[]
  emptyMessage?: string
  isSelf?: boolean
  firstName?: string
}

type ThreadNode = FeedNote & { children: ThreadNode[]; parentName?: string | null }

function initials(name: string) {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (p.length >= 2) return `${p[0][0]}${p[1][0]}`.toUpperCase()
  return (p[0] ?? '?').slice(0, 2).toUpperCase()
}

function relTime(iso: string) {
  const d = new Date(iso)
  const diff = Date.now() - d.getTime()
  if (Number.isNaN(diff)) return 'Recently'
  const min = Math.floor(diff / 60000)
  if (min < 60) return `${Math.max(min, 1)} minute${min === 1 ? '' : 's'} ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} hour${hr === 1 ? '' : 's'} ago`
  const day = Math.floor(hr / 24)
  if (day === 1) return 'yesterday'
  if (day < 7) return `${day} days ago`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function roleBadge(role: string | null) {
  const key = (role ?? '').toLowerCase()
  if (key === 'admin') return 'bg-[#EBF4EE] text-[#4A7A5C]'
  if (key === 'caregiver') return 'bg-[#FDF3EC] text-[#C47A3A]'
  return 'bg-[#F3EEE8] text-[#5C6D5F]'
}

function threadify(flat: FeedNote[]) {
  const map = new Map<string, ThreadNode>()
  flat.forEach((n) => map.set(n.id, { ...n, children: [], parentName: null }))
  const roots: ThreadNode[] = []
  for (const node of map.values()) {
    if (node.parent_id && map.has(node.parent_id)) {
      const parent = map.get(node.parent_id)!
      node.parentName = parent.author_name
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
}

function sortTree(nodes: ThreadNode[]): ThreadNode[] {
  return [...nodes]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((n) => ({ ...n, children: sortTree(n.children) }))
}

function buildNodeByIdMap(roots: ThreadNode[]): Map<string, ThreadNode> {
  const m = new Map<string, ThreadNode>()
  function walk(n: ThreadNode) {
    m.set(n.id, n)
    n.children.forEach(walk)
  }
  roots.forEach(walk)
  return m
}

function buildDepthByIdMap(roots: ThreadNode[]): Map<string, number> {
  const m = new Map<string, number>()
  function walk(n: ThreadNode, d: number) {
    m.set(n.id, d)
    n.children.forEach((c) => walk(c, d + 1))
  }
  roots.forEach((r) => walk(r, 0))
  return m
}

function ThreadedPost({
  node,
  depth,
  currentUserId,
  isAdmin,
  onReply,
  onDelete,
  onEdit,
  onPin,
  replyingTo,
  setReplyingTo,
  submitReply,
  isNew,
}: {
  node: ThreadNode
  depth: number
  currentUserId: string
  isAdmin: boolean
  onReply: (id: string) => void
  onDelete: (id: string) => void
  onEdit: (id: string, currentContent: string) => void
  onPin: (id: string) => void
  replyingTo: string | null
  setReplyingTo: (v: string | null) => void
  submitReply: (parentId: string, content: string) => Promise<void>
  isNew: boolean
}) {
  const [showReplies, setShowReplies] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [editText, setEditText] = useState(node.content)
  const [editError, setEditError] = useState<string | null>(null)
  const [editPending, startEditTransition] = useTransition()
  const [replyText, setReplyText] = useState('')
  const replyRef = useRef<HTMLTextAreaElement | null>(null)
  const visualDepth = Math.min(depth, 3)
  const hasReplies = node.children.length > 0

  useEffect(() => {
    if (replyingTo === node.id) replyRef.current?.focus()
  }, [replyingTo, node.id])

  return (
    <div className={`${visualDepth > 0 ? 'ml-4 border-l border-[#E8E0D8] pl-4' : ''}`}>
      <article className="rounded-xl border border-[#E8E0D8] bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
            {initials(node.author_name ?? 'Care')}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-[#1A2E22]">{node.author_name ?? 'Care Circle'}</p>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${roleBadge(node.author_role)}`}>
                {node.author_role ?? 'family'}
              </span>
              <span className="text-xs text-[#8A9A8D]">{relTime(node.created_at)}</span>
              {isNew ? <span className="h-2 w-2 rounded-full bg-[#7BAE8A]" aria-hidden /> : null}
              {node.is_pinned ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[10px] font-semibold text-[#4A7A5C]">
                  <span aria-hidden>📌</span> Pinned
                </span>
              ) : null}
            </div>
            <p className={`mt-2 text-sm leading-relaxed ${node.is_deleted ? 'italic text-[#5C6D5F]/50' : 'text-[#1A2E22]'}`}>
              {depth > 3 && node.parentName ? `Replying to ${node.parentName}: ` : ''}
              {node.content}
            </p>
            {node.updated_at && node.updated_at !== node.created_at && !node.is_deleted ? (
              <p className="mt-0.5 text-[10px] text-[#8A9A8D]">edited</p>
            ) : null}
            {!node.is_deleted ? (
              <div className="mt-3 flex items-center gap-3 text-sm text-[#5C6D5F]">
                <button type="button" onClick={() => onReply(node.id)} className="hover:text-[#1A2E22]">Reply</button>
                {isAdmin ? (
                  node.is_pinned ? (
                    <button type="button" onClick={() => onPin(node.id)} className="hover:text-[#1A2E22]">
                      Unpin
                    </button>
                  ) : (
                    <button type="button" onClick={() => onPin(node.id)} className="hover:text-[#1A2E22]">
                      Pin
                    </button>
                  )
                ) : null}
                {node.author_id === currentUserId && !node.is_deleted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditText(node.content)
                        setIsEditing(true)
                        setEditError(null)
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
                          onClick={() => {
                            setConfirmingDelete(false)
                            onDelete(node.id)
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
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(true)}
                        className="hover:text-[#1A2E22]"
                      >
                        Delete
                      </button>
                    )}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {replyingTo === node.id ? (
          <div className="mt-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
            <textarea
              ref={replyRef}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a reply..."
              className="min-h-[80px] w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!replyText.trim()) return
                  await submitReply(node.id, replyText.trim())
                  setReplyText('')
                  setReplyingTo(null)
                }}
                className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
              >
                Post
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
              onChange={(e) => setEditText(e.target.value)}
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
                  onClick={() => {
                    startEditTransition(async () => {
                      const result = await editNote(node.id, editText.trim())
                      if (result.error) {
                        setEditError(result.error)
                        return
                      }
                      setIsEditing(false)
                      setEditError(null)
                      onEdit(node.id, editText.trim())
                    })
                  }}
                  className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#4A7A5C] disabled:opacity-60"
                >
                  {editPending ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
            {editError ? (
              <p className="mt-1 text-xs text-[#A32D2D]">{editError}</p>
            ) : null}
          </div>
        ) : null}
      </article>

      {hasReplies ? (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowReplies((v) => !v)}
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
                  onReply={onReply}
                  onDelete={onDelete}
                  onEdit={onEdit}
                  onPin={onPin}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  submitReply={submitReply}
                  isNew={isNew}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function CareFeedHubClient({
  profileId,
  currentUserId,
  currentUserName,
  currentUserRole,
  isAdmin,
  initialNotes,
  initialWellWishesEnabled,
  initialPublicSlug,
  initialPendingWishes,
  emptyMessage,
  isSelf = true,
  firstName = "your loved one",
}: Props) {
  const [notes, setNotes] = useState<FeedNote[]>(initialNotes)
  const [composer, setComposer] = useState('')
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [wellEnabled, setWellEnabled] = useState(initialWellWishesEnabled)
  const [slug, setSlug] = useState<string | null>(initialPublicSlug)
  const [pendingWishes, setPendingWishes] = useState<PendingWish[]>(initialPendingWishes)
  const [lastVisit, setLastVisit] = useState<number>(0)
  const [composerError, setComposerError] = useState<string | null>(null)
  const [composerSuccess, setComposerSuccess] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const profileLoadIdRef = useRef(0)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)
  const composerSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const prev = Number(window.localStorage.getItem('kincare_care_feed_last_visit') ?? '0')
    setLastVisit(prev)
    window.localStorage.setItem('kincare_care_feed_last_visit', String(Date.now()))
  }, [profileId])

  useEffect(() => {
    profileLoadIdRef.current += 1
    const requestId = profileLoadIdRef.current
    setNotes([])
    setReplyingTo(null)
    setComposerError(null)

    const loadNotes = async () => {
      const res = await getNotes(profileId)
      if (profileLoadIdRef.current !== requestId) return
      setNotes(res.data ?? [])
    }

    void loadNotes()
  }, [profileId])

  useEffect(() => {
    return () => {
      if (composerSuccessTimerRef.current) clearTimeout(composerSuccessTimerRef.current)
    }
  }, [])

  const roots = sortTree(threadify(notes))
  const pinned = notes.filter((n) => n.is_pinned && !n.is_deleted)
  const nonPinnedRoots = roots.filter((r) => !r.is_pinned)
  const nodeByIdMap = buildNodeByIdMap(roots)
  const depthByIdMap = buildDepthByIdMap(roots)

  async function refreshNotes() {
    const res = await getNotes(profileId)
    if (res.data) setNotes(res.data)
  }

  async function applyCreateResponse(
    res: Awaited<ReturnType<typeof createNote>>,
    opts?: { clearComposer?: boolean; clearReplyTo?: boolean },
  ) {
    if (res.error) {
      setComposerError(res.error)
      setComposerSuccess(null)
      return
    }
    setComposerError(null)
    setComposerSuccess('✓ Posted to your Care Feed')
    if (composerSuccessTimerRef.current) clearTimeout(composerSuccessTimerRef.current)
    composerSuccessTimerRef.current = setTimeout(() => setComposerSuccess(null), 3000)
    if (res.data) {
      setNotes((prev) => [res.data as FeedNote, ...prev])
    } else {
      await refreshNotes()
    }
    if (opts?.clearComposer) setComposer('')
    if (opts?.clearReplyTo) setReplyingTo(null)
  }

  async function postRoot() {
    if (!composer.trim()) return
    startTransition(async () => {
      const res = await createNote(profileId, composer.trim())
      await applyCreateResponse(res, { clearComposer: true })
    })
  }

  async function postReply(parentId: string, content: string) {
    startTransition(async () => {
      const res = await createNote(profileId, content, parentId)
      await applyCreateResponse(res, { clearReplyTo: true })
    })
  }

  function handleDelete(noteId: string) {
    startTransition(async () => {
      await deleteNote(noteId)
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? { ...n, is_deleted: true, is_pinned: false, content: '[This post was removed]' }
            : n,
        ),
      )
    })
  }

  function handlePin(noteId: string) {
    startTransition(async () => {
      setNotes((prev) =>
        prev.map((note) =>
          note.id === noteId ? { ...note, is_pinned: !note.is_pinned } : note,
        ),
      )

      const res = await pinNote(noteId, profileId)
      if (res.error) {
        setNotes((prev) =>
          prev.map((note) =>
            note.id === noteId ? { ...note, is_pinned: !note.is_pinned } : note,
          ),
        )
      }
    })
  }

  function handleEdit(noteId: string, newContent: string) {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, content: newContent, updated_at: new Date().toISOString() }
          : n,
      ),
    )
  }

  function toggleWishes() {
    startTransition(async () => {
      const res = await toggleWellWishesPage(profileId, !wellEnabled)
      if (!res.error) {
        setWellEnabled((v) => !v)
        if (res.slug) setSlug(res.slug)
      }
    })
  }

  function moderateWish(wishId: string, action: 'approved' | 'rejected') {
    startTransition(async () => {
      const res = await moderateWellWish(wishId, action)
      if (!res.error) {
        setPendingWishes((prev) => prev.filter((w) => w.id !== wishId))
        const refreshed = await getWellWishes(profileId, 'pending')
        setPendingWishes((refreshed.data as PendingWish[]) ?? [])
      }
    })
  }

  const shareUrl = slug ? `https://kincare.app/circle/${slug}` : null

  return (
    <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-[#1A2E22]">Care Feed</h2>
          <p className="mt-1 text-sm text-[#5C6D5F]">Coordinate updates with your care circle in one threaded feed.</p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-full border border-[#E8E0D8] bg-white p-2 text-[#5C6D5F] transition hover:text-[#1A2E22]"
            aria-label="Open care feed settings"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        ) : null}
      </div>

      {pinned.length > 0 ? (
        <section className="mb-5 rounded-xl border border-[#7BAE8A]/25 bg-[#EBF4EE] p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#4A7A5C]">
            📌 Pinned
          </p>
          <div className="space-y-3">
            {[...pinned]
              .sort(
                (a, b) =>
                  new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
              )
              .map((p) => {
                const node = nodeByIdMap.get(p.id)
                if (!node) return null
                const depth = depthByIdMap.get(p.id) ?? 0
                return (
                  <ThreadedPost
                    key={p.id}
                    node={node}
                    depth={depth}
                    currentUserId={currentUserId}
                    isAdmin={isAdmin}
                    onReply={(id) => setReplyingTo(id)}
                    onDelete={handleDelete}
                    onEdit={handleEdit}
                    onPin={handlePin}
                    replyingTo={replyingTo}
                    setReplyingTo={setReplyingTo}
                    submitReply={postReply}
                    isNew={new Date(node.created_at).getTime() > lastVisit}
                  />
                )
              })}
          </div>
        </section>
      ) : null}

      <section className="mb-6 rounded-xl border border-[#E8E0D8] bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
            {initials(currentUserName)}
          </div>
          <div className="min-w-0 flex-1">
            <textarea
              ref={composerRef}
              value={composer}
              onChange={(e) => setComposer(e.target.value)}
              placeholder="Share an update with your care circle..."
              className="min-h-[100px] w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className={`text-xs ${composer.length > 900 ? 'text-[#A32D2D]' : 'text-[#8A9A8D]'}`}>
                {composer.length > 0 ? `${composer.length}/1000` : ''}
              </span>
              <button
                type="button"
                disabled={pending || !composer.trim()}
                onClick={postRoot}
                className="rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C] disabled:opacity-60"
              >
                Post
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

      <section className="space-y-3">
        {pinned.length === 0 && nonPinnedRoots.length === 0 ? (
          <div className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-4 text-center">
            <p className="font-display text-lg font-medium text-[#1A2E22]">No posts yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#5C6D5F]">
              {emptyMessage ??
                (isSelf
                  ? "This is where your care circle shares updates. Post your first update to get the conversation started."
                  : `This is where your circle shares updates about ${firstName}'s care. Be the first to post.`)}
            </p>
            <button
              type="button"
              onClick={() => composerRef.current?.focus()}
              className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
            >
              Post first update
            </button>
          </div>
        ) : null}
        {nonPinnedRoots.map((node) => (
          <ThreadedPost
            key={node.id}
            node={node}
            depth={0}
            currentUserId={currentUserId}
            isAdmin={isAdmin}
            onReply={(id) => setReplyingTo(id)}
            onDelete={handleDelete}
            onEdit={handleEdit}
            onPin={handlePin}
            replyingTo={replyingTo}
            setReplyingTo={setReplyingTo}
            submitReply={postReply}
            isNew={new Date(node.created_at).getTime() > lastVisit}
          />
        ))}
      </section>

      {isAdmin ? (
        <div className={`fixed inset-y-0 right-0 z-50 w-full max-w-md border-l border-[#E8E0D8] bg-white shadow-xl transition-transform duration-300 ${settingsOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="flex items-center justify-between border-b border-[#E8E0D8] px-5 py-4">
            <h3 className="font-display text-xl text-[#1A2E22]">Feed Settings</h3>
            <button type="button" onClick={() => setSettingsOpen(false)} className="text-sm text-[#5C6D5F] hover:text-[#1A2E22]">Close</button>
          </div>
          <div className="space-y-5 p-5">
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#1A2E22]">Well-Wishes Page</p>
                <button
                  type="button"
                  onClick={toggleWishes}
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${wellEnabled ? 'bg-[#7BAE8A] text-white' : 'bg-white text-[#5C6D5F] border border-[#E8E0D8]'}`}
                >
                  {wellEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
              {wellEnabled && shareUrl ? (
                <div className="mt-3 rounded-lg border border-[#E8E0D8] bg-white p-3">
                  <p className="text-xs text-[#8A9A8D]">Shareable URL</p>
                  <p className="mt-1 break-all text-sm text-[#1A2E22]">{shareUrl}</p>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(shareUrl)}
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
                <span className="rounded-full bg-[#fdf4f2] px-2 py-0.5 text-xs text-[#9b4336]">{pendingWishes.length}</span>
              </p>
              <div className="space-y-2">
                {pendingWishes.map((wish) => (
                  <article key={wish.id} className="rounded-xl border border-[#E8E0D8] bg-white p-3">
                    <p className="text-sm font-medium text-[#1A2E22]">{wish.sender_name}</p>
                    {wish.sender_email ? <p className="text-xs text-[#8A9A8D]">{wish.sender_email}</p> : null}
                    <p className="mt-2 text-sm text-[#5C6D5F]">{wish.message}</p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => moderateWish(wish.id, 'approved')}
                        className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => moderateWish(wish.id, 'rejected')}
                        className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-sm text-[#5C6D5F] hover:text-[#1A2E22]"
                      >
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
                {pendingWishes.length === 0 ? <p className="text-sm text-[#8A9A8D]">No pending submissions.</p> : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
