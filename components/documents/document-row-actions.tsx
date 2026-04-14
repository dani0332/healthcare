'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { deleteDocument, getDocumentSignedUrl } from '@/app/actions/document'

type Props = {
  documentId: string
}

export function DocumentRowActions({ documentId }: Props) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleDownload() {
    setError(null)
    startTransition(async () => {
      const result = await getDocumentSignedUrl(documentId)
      if ('error' in result && result.error) {
        setError(result.error)
        return
      }
      if ('url' in result && result.url) {
        window.open(result.url, '_blank', 'noopener,noreferrer')
      }
    })
  }

  function handleDelete() {
    if (!window.confirm('Delete this document? This cannot be undone.')) {
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await deleteDocument(documentId)
      if (result?.error) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {error && (
        <p className="max-w-[220px] text-right text-xs text-[#9b4336]">{error}</p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={isPending}
          className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6a9e7a] disabled:opacity-60"
        >
          View / download
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={isPending}
          className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] disabled:opacity-60"
        >
          Delete
        </button>
      </div>
    </div>
  )
}
