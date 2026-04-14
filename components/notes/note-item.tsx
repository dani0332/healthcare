'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteNote } from '@/app/actions/note'
import { formatRelativeTime } from '@/lib/relative-time'

export type NoteItemData = {
  id: string
  author_id: string
  author_name: string | null
  content: string
  created_at: string
}

type Props = {
  note: NoteItemData
  currentUserId: string
}

const AVATAR_PALETTE = [
  { bg: '#7BAE8A', fg: '#ffffff' },
  { bg: '#F2A97E', fg: '#1a2e22' },
  { bg: '#6BB5E8', fg: '#0f1f2d' },
  { bg: '#B8A9D9', fg: '#1a1226' },
]

function initialsFromAuthor(name: string | null, authorId: string) {
  const base = (name ?? '').trim() || authorId
  const parts = base.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase().slice(0, 2)
  }
  const compact = base.replace(/[^a-zA-Z0-9]/g, '')
  return compact.slice(0, 2).toUpperCase() || 'KC'
}

function paletteIndex(name: string | null, authorId: string) {
  const key = (name ?? '').trim() || authorId
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash + key.charCodeAt(i) * (i + 1)) % 2147483647
  }
  return Math.abs(hash) % AVATAR_PALETTE.length
}

export function NoteItem({ note, currentUserId }: Props) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const displayName = note.author_name?.trim() || 'Care Team Member'
  const initials = useMemo(
    () => initialsFromAuthor(note.author_name, note.author_id),
    [note.author_name, note.author_id],
  )
  const palette = AVATAR_PALETTE[paletteIndex(note.author_name, note.author_id)]

  const relative = useMemo(() => {
    return formatRelativeTime(note.created_at, new Date())
  }, [note.created_at])

  const canDelete = note.author_id === currentUserId

  function handleDelete() {
    if (!window.confirm('Delete this note? This cannot be undone.')) return
    setError(null)
    startTransition(async () => {
      const result = await deleteNote(note.id, note.author_id)
      if (result?.error) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <article className="rounded-xl border border-[#7BAE8A]/20 bg-white px-4 py-4 shadow-sm transition hover:border-[#7BAE8A]/35">
      <div className="flex gap-3">
        <div
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold"
          style={{ backgroundColor: palette.bg, color: palette.fg }}
          aria-hidden
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold text-[#1a2e22]">{displayName}</p>
            <time
              className="text-xs text-[#5c6d5f]"
              dateTime={note.created_at}
              title={new Date(note.created_at).toLocaleString()}
            >
              {relative}
            </time>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#2d4a38]">
            {note.content}
          </p>
          {error && <p className="mt-2 text-xs text-[#9b4336]">{error}</p>}
        </div>
        {canDelete && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="shrink-0 self-start rounded-lg border border-[#c45c4a]/35 bg-white px-2.5 py-1 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] disabled:opacity-60"
          >
            {isPending ? '…' : 'Delete'}
          </button>
        )}
      </div>
    </article>
  )
}
