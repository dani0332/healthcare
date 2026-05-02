'use client'

import { useState, useTransition } from 'react'
import { acceptTerms } from '@/app/actions/terms'
import { useRouter } from 'next/navigation'

type Props = {
  destination: string
}

export function TermsAcceptanceGate({ destination }: Props) {
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!checked) return
    setError(null)
    startTransition(async () => {
      const result = await acceptTerms()
      if (result.error) {
        setError(result.error)
        return
      }
      router.push(destination)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div className="rounded-2xl border border-[#E8E0D8] bg-white p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-[#7BAE8A]"
          />
          <span className="text-sm text-[#1A2E22]">
            I have read and agree to the{' '}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#7BAE8A] underline underline-offset-2 hover:text-[#4A7A5C]"
            >
              KinCare Terms of Service
            </a>
          </span>
        </label>
      </div>

      {error && (
        <p className="text-sm text-[#A32D2D]">{error}</p>
      )}

      <button
        type="submit"
        disabled={!checked || pending}
        className="w-full rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
      >
        {pending ? 'Saving...' : 'Agree and go to dashboard'}
      </button>
    </form>
  )
}
