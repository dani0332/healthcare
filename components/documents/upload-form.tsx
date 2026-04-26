'use client'

import type { FormEvent } from 'react'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { uploadDocument } from '@/app/actions/document'

const MAX_BYTES = 10 * 1024 * 1024

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'prescription', label: 'Prescription' },
  { value: 'legal', label: 'Legal' },
  { value: 'medical-record', label: 'Medical record' },
  { value: 'glasses-rx', label: 'Glasses Rx' },
  { value: 'other', label: 'Other' },
]

type Props = {
  profileId: string
}

export function UploadForm({ profileId }: Props) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('general')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [isPending, startTransition] = useTransition()
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fieldClass =
    'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  function clearProgressTimer() {
    if (progressTimer.current) {
      clearInterval(progressTimer.current)
      progressTimer.current = null
    }
  }

  useEffect(() => {
    return () => {
      clearProgressTimer()
      if (successTimer.current) clearTimeout(successTimer.current)
    }
  }, [])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!file) {
      setError('Please choose a file to upload.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('This file is too large. Maximum size is 10 MB.')
      return
    }

    const formData = new FormData()
    formData.set('profileId', profileId)
    formData.set('name', name)
    formData.set('description', description)
    formData.set('category', category)
    formData.set('file', file)

    setProgress(8)
    clearProgressTimer()
    progressTimer.current = setInterval(() => {
      setProgress((p) => (p >= 88 ? 88 : p + 6))
    }, 160)

    startTransition(async () => {
      const result = await uploadDocument(formData)
      clearProgressTimer()
      if (result?.error) {
        setProgress(0)
        setError(result.error)
        setSuccessMessage(null)
        return
      }
      setProgress(100)
      setError(null)
      setSuccessMessage(`✓ ${file.name} uploaded to your vault`)
      setName('')
      setDescription('')
      setCategory('general')
      setFile(null)
      setTimeout(() => setProgress(0), 400)
      if (successTimer.current) clearTimeout(successTimer.current)
      successTimer.current = setTimeout(() => setSuccessMessage(null), 3000)
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="doc-name">
          Document name <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="doc-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={fieldClass}
          placeholder="e.g. Insurance card — front"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="doc-desc">
          Description
        </label>
        <input
          id="doc-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={fieldClass}
          placeholder="Optional short description"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="doc-category">
          Category <span className="text-[#b85a2c]">*</span>
        </label>
        <select
          id="doc-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={fieldClass}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelClass} htmlFor="doc-file">
          File <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="doc-file"
          type="file"
          required
          accept=".pdf,.jpg,.jpeg,.png,.heic,application/pdf,image/jpeg,image/png,image/heic"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null
            setFile(f)
            if (f && f.size > MAX_BYTES) {
              setError('This file is too large. Maximum size is 10 MB.')
            } else {
              setError(null)
            }
          }}
          className={`${fieldClass} py-2 file:mr-4 file:rounded-md file:border-0 file:bg-[#F2A97E] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white`}
        />
        <p className="mt-1 text-xs text-[#5c6d5f]">PDF, JPG, PNG, or HEIC. Max 10 MB.</p>
      </div>

      {(isPending || progress > 0) && (
        <div>
          <div className="mb-1 flex justify-between text-xs font-medium text-[#45785A]">
            <span>Upload progress</span>
            <span>{isPending ? `${Math.min(progress, 99)}%` : '100%'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#7BAE8A]/20">
            <div
              className="h-full rounded-full bg-[#7BAE8A] transition-[width] duration-200 ease-out"
              style={{ width: `${isPending ? Math.min(progress, 99) : 100}%` }}
            />
          </div>
        </div>
      )}

      {successMessage ? (
        <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#EBF4EE] px-3 py-2 text-sm text-[#4A7A5C]">
          {successMessage}
        </p>
      ) : null}

      <div className="border-t border-[#7BAE8A]/20 pt-6">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
              Uploading…
            </span>
          ) : (
            'Upload document'
          )}
        </button>
      </div>
    </form>
  )
}
