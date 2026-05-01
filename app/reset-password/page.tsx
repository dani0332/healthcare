'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setPending(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({
      password
    })
    setPending(false)

    if (error) {
      setError('Could not update password. Your reset link may have expired. Please request a new one.')
      return
    }

    setDone(true)
    setTimeout(() => router.push('/dashboard'), 2000)
  }

  if (done) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3EEE8] px-4 py-12">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-8 shadow-sm text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#EBF4EE]">
              <svg className="h-6 w-6 text-[#7BAE8A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="font-display text-xl text-[#1A2E22]">
              Password updated
            </h2>
            <p className="mt-2 text-sm text-[#5C6D5F]">
              Your password has been changed successfully. Redirecting you to the dashboard...
            </p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3EEE8] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl text-[#1A2E22]">
            KinCare
          </h1>
        </div>
        <div className="rounded-2xl border border-[#E8E0D8] bg-white p-8 shadow-sm">
          <h2 className="font-display text-xl text-[#1A2E22]">
            Set a new password
          </h2>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            Choose a strong password of at least 8 characters.
          </p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-medium text-[#2d4a38]">
                New password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
              />
            </div>
            <div>
              <label htmlFor="confirm" className="mb-1 block text-sm font-medium text-[#2d4a38]">
                Confirm new password
              </label>
              <input
                id="confirm"
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat your password"
                className="w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
              />
            </div>

            {error && (
              <p className="text-sm text-[#A32D2D]">{error}</p>
            )}

            <button
              type="submit"
              disabled={pending || !password || !confirm}
              className="w-full rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              {pending ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
