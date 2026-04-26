'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setUserMode } from '@/app/actions/onboarding'

type Mode = 'self' | 'caregiver'

export function OnboardingModeStepForm() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function cardClass(selected: boolean) {
    return [
      'rounded-2xl border-2 p-4 text-left transition-all duration-200',
      selected
        ? 'border-[#7BAE8A] bg-[#EBF4EE]'
        : 'border-[#E8E0D8] bg-white hover:border-[#d9cec3]',
    ].join(' ')
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" className={cardClass(mode === 'self')} onClick={() => setMode('self')}>
          <div className="text-2xl" aria-hidden>
            🧘
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">My Health</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5C6D5F]">
            Track your own medications, appointments, and health records
          </p>
        </button>

        <button
          type="button"
          className={cardClass(mode === 'caregiver')}
          onClick={() => setMode('caregiver')}
        >
          <div className="text-2xl" aria-hidden>
            🤝
          </div>
          <p className="mt-3 font-semibold text-[#1A2E22]">Someone I care for</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5C6D5F]">
            Coordinate care for a parent, spouse, or loved one
          </p>
        </button>
      </div>

      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        disabled={isPending || !mode}
        onClick={() => {
          if (!mode) return
          setError(null)
          startTransition(async () => {
            const result = await setUserMode(mode)
            if ('error' in result) {
              setError(result.error)
              return
            }
            router.push('/onboarding/preview')
            router.refresh()
          })
        }}
        className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? 'Saving…' : 'Continue'}
      </button>
    </div>
  )
}
