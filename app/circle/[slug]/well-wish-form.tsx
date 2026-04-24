'use client'

import { useState, useTransition } from 'react'
import { submitWellWish } from '@/app/actions/well-wishes'

type Props = {
  profileId: string
}

export function WellWishForm({ profileId }: Props) {
  const [senderName, setSenderName] = useState('')
  const [senderEmail, setSenderEmail] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [isPending, startTransition] = useTransition()

  const max = 500
  const remaining = max - message.length

  if (success) {
    return (
      <div className="rounded-2xl border border-[#7BAE8A]/30 bg-[#EBF4EE] px-5 py-4 text-sm text-[#2d5c3d]">
        Your message has been sent and is awaiting review.
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        if (!senderName.trim()) {
          setError('Your name is required.')
          return
        }
        if (!message.trim()) {
          setError('Message is required.')
          return
        }
        if (message.length > max) {
          setError('Message must be 500 characters or fewer.')
          return
        }

        startTransition(async () => {
          if (website.trim()) {
            setSuccess(true)
            return
          }
          const res = await submitWellWish(
            profileId,
            senderName.trim(),
            senderEmail.trim() || undefined,
            message.trim(),
          )
          if (res.error) {
            setError(res.error)
            return
          }
          setSuccess(true)
        })
      }}
      className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm"
    >
      <h2 className="font-display text-xl text-[#1A2E22]">Send your well wishes</h2>

      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[#1A2E22]">Your Name</span>
          <input
            required
            type="text"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            className="w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[#1A2E22]">Email</span>
          <input
            type="email"
            placeholder="Never shown publicly"
            value={senderEmail}
            onChange={(e) => setSenderEmail(e.target.value)}
            className="w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[#1A2E22]">Message</span>
          <textarea
            required
            maxLength={max}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="min-h-[120px] w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20"
          />
          <p className="mt-1 text-xs text-[#8A9A8D]">{remaining} characters remaining</p>
        </label>

        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="hidden"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="mt-4">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60"
        >
          Send Well Wishes
        </button>
        {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
      </div>
    </form>
  )
}
