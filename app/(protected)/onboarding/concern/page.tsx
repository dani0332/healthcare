'use client'

import { useState, useTransition, type FC } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { savePrimaryConcern } from '@/app/actions/onboarding'

type Concern = 'medications' | 'appointments' | 'emergency' | 'coordination'

function IconPill() {
  return (
    <svg width="22" height="22" fill="none" stroke="currentColor"
      viewBox="0 0 24 24" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.5 20H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H20a2 2 0 0 1 2 2v3"/>
      <circle cx="18" cy="18" r="3"/>
      <path d="m22 22-1.5-1.5"/>
      <path d="M12 12h4"/>
      <path d="M12 16h2"/>
    </svg>
  )
}

function IconCalendar() {
  return (
    <svg width="22" height="22" fill="none" stroke="currentColor"
      viewBox="0 0 24 24" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="4" rx="2" ry="2"/>
      <line x1="16" x2="16" y1="2" y2="6"/>
      <line x1="8" x2="8" y1="2" y2="6"/>
      <line x1="3" x2="21" y1="10" y2="10"/>
      <path d="M8 14h.01"/>
      <path d="M12 14h.01"/>
      <path d="M16 14h.01"/>
      <path d="M8 18h.01"/>
      <path d="M12 18h.01"/>
    </svg>
  )
}

function IconShield() {
  return (
    <svg width="22" height="22" fill="none" stroke="currentColor"
      viewBox="0 0 24 24" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      <path d="m9 12 2 2 4-4"/>
    </svg>
  )
}

function IconPeople() {
  return (
    <svg width="22" height="22" fill="none" stroke="currentColor"
      viewBox="0 0 24 24" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  )
}

const OPTIONS: {
  value: Concern
  label: string
  description: string
  icon: FC
  iconBg: string
  iconColor: string
}[] = [
  {
    value: 'medications',
    label: 'Medications and refills',
    description: 'Making sure nothing is missed or runs out',
    icon: IconPill,
    iconBg: '#EBF4EE',
    iconColor: '#2D6A4F',
  },
  {
    value: 'appointments',
    label: 'Upcoming appointments',
    description: 'Keeping track of doctors and specialists',
    icon: IconCalendar,
    iconBg: '#FDF3EC',
    iconColor: '#C47A3A',
  },
  {
    value: 'emergency',
    label: 'Emergency information',
    description: 'Having the right info ready when it matters most',
    icon: IconShield,
    iconBg: '#FEE2E2',
    iconColor: '#991B1B',
  },
  {
    value: 'coordination',
    label: 'Family coordination',
    description: 'Keeping everyone on the same page',
    icon: IconPeople,
    iconBg: '#EBF1FB',
    iconColor: '#1A5FA0',
  },
]

export default function ConcernPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const profileId = searchParams.get('profileId') ?? ''
  const [selected, setSelected] = useState<Concern | null>(null)
  const [pending, startTransition] = useTransition()

  const nextHref = profileId
    ? `/onboarding/health-info?profileId=${profileId}`
    : '/onboarding/health-info'

  function handleContinue() {
    if (!selected) {
      router.push(nextHref)
      return
    }
    startTransition(async () => {
      await savePrimaryConcern(selected)
      router.push(nextHref)
    })
  }

  function handleSkip() {
    router.push(nextHref)
  }

  return (
    <main className="flex min-h-screen flex-col items-center
      justify-center bg-[#F3EEE8] px-4 py-12">
      <div className="w-full max-w-md">

        {/* Header */}
        <div className="mb-8 text-center">
          <p className="text-sm font-medium text-[#7BAE8A]">
            Almost there
          </p>
          <h1 className="mt-2 font-display text-2xl
            text-[#1A2E22]">
            What's the one thing you're most worried
            about losing track of?
          </h1>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            We'll make sure this is the first thing
            you set up.
          </p>
        </div>

        {/* Options */}
        <div className="space-y-3">
          {OPTIONS.map((option) => {
            const isSelected = selected === option.value
            const Icon = option.icon
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelected(option.value)}
                className={`w-full rounded-2xl border px-4 
                  py-4 text-left transition-all ${
                  isSelected
                    ? 'border-[#7BAE8A] bg-[#EBF4EE] shadow-sm'
                    : 'border-[#E8E0D8] bg-white hover:border-[#7BAE8A]/50 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center gap-4">
                  {/* Icon container */}
                  <div
                    className="flex h-11 w-11 shrink-0 
                      items-center justify-center rounded-xl
                      transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? option.iconBg
                        : option.iconBg,
                      color: option.iconColor,
                    }}
                  >
                    <Icon />
                  </div>

                  {/* Text */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold 
                      text-[#1A2E22]">
                      {option.label}
                    </p>
                    <p className="mt-0.5 text-xs 
                      text-[#5C6D5F]">
                      {option.description}
                    </p>
                  </div>

                  {/* Selected checkmark */}
                  {isSelected && (
                    <div className="flex h-5 w-5 shrink-0
                      items-center justify-center rounded-full
                      bg-[#7BAE8A]">
                      <svg
                        className="h-3 w-3 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Actions */}
        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={pending}
            className="w-full rounded-2xl bg-[#7BAE8A] px-6
              py-3 text-sm font-semibold text-white shadow-sm
              hover:opacity-95 disabled:opacity-40
              transition-opacity"
          >
            {pending ? 'Saving...' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={handleSkip}
            disabled={pending}
            className="w-full text-center text-sm
              text-[#5C6D5F] hover:text-[#1A2E22]
              transition-colors"
          >
            Skip for now
          </button>
        </div>

      </div>
    </main>
  )
}
