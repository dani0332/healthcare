'use client'

import type { FormEvent } from 'react'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createNote } from '@/app/actions/note'

const MAX = 1000

type Props = {
  profileId: string
}

export function NoteForm({ profileId }: Props) {
  const router = useRouter()
  const [content, setContent] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const remaining = MAX - content.length

  const fieldClass =
    'w-full min-h-[140px] resize-y rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-3 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const trimmed = content.trim()
    if (!trimmed) {
      setError('Please enter at least one character.')
      return
    }
    if (trimmed.length > MAX) {
      setError(`Notes can be at most ${MAX} characters.`)
      return
    }

    startTransition(async () => {
      const result = await createNote({ profileId, content: trimmed })
      if (result?.error) {
        setError(result.error)
        return
      }
      setContent('')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      )}

      <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="note-content">
        New note
      </label>
      <textarea
        id="note-content"
        required
        minLength={1}
        maxLength={MAX}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className={fieldClass}
        placeholder="Add a care note, observation, or update for the care circle..."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p
          className={`text-xs ${remaining < 0 ? 'font-semibold text-[#9b4336]' : 'text-[#5c6d5f]'}`}
        >
          {remaining < 0 ? 0 : remaining} character{remaining === 1 ? '' : 's'} remaining
        </p>
        <button
          type="submit"
          disabled={isPending || !content.trim()}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
              Posting…
            </span>
          ) : (
            'Post note'
          )}
        </button>
      </div>
    </form>
  )
}
