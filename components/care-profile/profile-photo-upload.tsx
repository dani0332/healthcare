'use client'

import Image from 'next/image'
import { useRef, useState, useTransition } from 'react'
import { uploadProfilePhoto, deleteProfilePhoto } from '@/app/actions/profile-photo'

type Props = {
  profileId: string
  currentPhotoUrl: string | null
  elderName: string
}

function Initials({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-[#1A2E22] text-2xl font-semibold text-[#7BAE8A]">
      {initials}
    </div>
  )
}

export function ProfilePhotoUpload({ profileId, currentPhotoUrl, elderName }: Props) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(currentPhotoUrl)
  const [isPending, startTransition] = useTransition()
  const [isDeleting, startDeleteTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setSuccess(null)

    const formData = new FormData()
    formData.append('profileId', profileId)
    formData.append('photo', file)

    startTransition(async () => {
      const res = await uploadProfilePhoto(formData)
      if (res.error) {
        setError(res.error)
        return
      }
      if (res.url) {
        setPhotoUrl(res.url)
        setSuccess('Photo updated successfully.')
        setTimeout(() => setSuccess(null), 3000)
      }
    })

    // Reset input so same file can be re-selected
    e.target.value = ''
  }

  function handleDelete() {
    if (!window.confirm('Remove this profile photo?')) return
    setError(null)
    startDeleteTransition(async () => {
      const res = await deleteProfilePhoto(profileId)
      if (res.error) {
        setError(res.error)
        return
      }
      setPhotoUrl(null)
      setSuccess('Photo removed.')
      setTimeout(() => setSuccess(null), 3000)
    })
  }

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      {/* Avatar display */}
      <div className="relative shrink-0">
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={`${elderName} profile photo`}
            width={96}
            height={96}
            className="h-24 w-24 rounded-2xl object-cover border border-[#E8E0D8]"
            unoptimized
          />
        ) : (
          <Initials name={elderName} />
        )}
        {(isPending || isDeleting) ? (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/30">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          </div>
        ) : null}
      </div>

      {/* Controls */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isPending || isDeleting}
            className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE] disabled:opacity-60"
          >
            {isPending ? 'Uploading...' : photoUrl ? 'Change photo' : 'Upload photo'}
          </button>
          {photoUrl ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isPending || isDeleting}
              className="rounded-full border border-[#c45c4a]/35 bg-white px-4 py-2 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2] disabled:opacity-60"
            >
              {isDeleting ? 'Removing...' : 'Remove photo'}
            </button>
          ) : null}
        </div>
        <p className="text-xs text-[#8A9A8D]">JPEG, PNG or WebP · Max 2MB</p>
        {error ? (
          <p className="text-sm font-medium text-[#9b4336]">{error}</p>
        ) : null}
        {success ? (
          <p className="text-sm font-medium text-[#2d5c3d]">✓ {success}</p>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden
      />
    </div>
  )
}
