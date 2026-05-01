'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    )

    setPending(false)

    if (error) {
      setError('Something went wrong. Please try again.')
      return
    }

    setSubmitted(true)
  }

  if (submitted) {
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
              Check your email
            </h2>
            <p className="mt-2 text-sm text-[#5C6D5F]">
              If an account exists for that email address, you will receive a password reset link shortly.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-block text-sm font-medium text-[#7BAE8A] hover:text-[#4A7A5C] underline underline-offset-2"
            >
              Back to sign in
            </Link>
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
            Reset your password
          </h2>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            Enter your email address and we will send you a link to reset your password.
          </p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-sm font-medium text-[#2d4a38]"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
              />
            </div>

            {error && (
              <p className="text-sm text-[#A32D2D]">{error}</p>
            )}

            <button
              type="submit"
              disabled={pending || !email.trim()}
              className="w-full rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              {pending ? 'Sending...' : 'Send reset link'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <Link
              href="/login"
              className="text-sm text-[#5C6D5F] hover:text-[#1A2E22] underline underline-offset-2"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
