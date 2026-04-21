'use client'

import { useState, useTransition } from 'react'
import { updatePassword } from '@/app/actions/settings'

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    startTransition(async () => {
      const res = await updatePassword(currentPassword, newPassword)
      if (res.error) {
        setError(res.error)
        return
      }
      setSuccess('Password updated successfully.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    })
  }

  const inputClass = 'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="current-password">
          Current password
        </label>
        <input
          id="current-password"
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className={inputClass}
          placeholder="Enter current password"
          autoComplete="current-password"
          disabled={isPending}
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="new-password">
          New password
        </label>
        <input
          id="new-password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className={inputClass}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          disabled={isPending}
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="confirm-password">
          Confirm new password
        </label>
        <input
          id="confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={inputClass}
          placeholder="Repeat new password"
          autoComplete="new-password"
          disabled={isPending}
        />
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
        disabled={isPending || !currentPassword || !newPassword || !confirmPassword}
        className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-[#4A7A5C] disabled:opacity-60"
      >
        {isPending ? 'Updating...' : 'Update password'}
      </button>
    </form>
  )
}
