'use client'

import { useState, useTransition } from 'react'
import { updateAccountName } from '@/app/actions/settings'

type Props = {
  initialFullName: string
  email: string
  provider: string
  initials: string
}

export function AccountForm({ initialFullName, email, provider, initials }: Props) {
  const [fullName, setFullName] = useState(initialFullName)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const res = await updateAccountName(fullName)
      if (res.error) {
        setError(res.error)
        return
      }
      setSuccess('Name updated successfully.')
    })
  }

  const inputClass = 'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#1A2E22] text-lg font-semibold text-[#7BAE8A]">
          {initials}
        </div>
        <div>
          <p className="text-sm font-medium text-[#1A2E22]">{initialFullName || email}</p>
          <p className="text-sm text-[#8A9A8D]">{email}</p>
          <p className="mt-1 text-xs text-[#8A9A8D] capitalize">
            Signed in with {provider}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass} htmlFor="full-name">
            Display name
          </label>
          <input
            id="full-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
            placeholder="Your full name"
            disabled={isPending}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor="email">
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            className={`${inputClass} cursor-not-allowed opacity-60`}
            disabled
            readOnly
          />
          <p className="mt-1 text-xs text-[#8A9A8D]">
            {provider === 'email'
              ? 'Contact support to change your email address.'
              : `Managed by ${provider}.`}
          </p>
        </div>

        {error ? (
          <p className="rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="rounded-lg border border-[#7BAE8A]/35 bg-[#EBF4EE] px-3 py-2 text-sm text-[#2d5c3d]">
            {success}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPending || fullName.trim() === initialFullName}
          className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-[#4A7A5C] disabled:opacity-60"
        >
          {isPending ? 'Saving...' : 'Save name'}
        </button>
      </form>
    </div>
  )
}
