'use client'

import { useState, useTransition } from 'react'
import { updateNotificationPreferences } from '@/app/actions/settings'

type Prefs = {
  notify_medication_reminders: boolean
  notify_refill_alerts: boolean
  notify_appointment_reminders: boolean
  notify_bill_alerts: boolean
  notify_checkin_reminder: boolean
}

type Props = {
  initialPrefs: Prefs
}

const NOTIFICATION_ITEMS: { key: keyof Prefs; label: string; description: string }[] = [
  {
    key: 'notify_medication_reminders',
    label: 'Medication reminders',
    description: 'Reminders when medications are due to be taken',
  },
  {
    key: 'notify_refill_alerts',
    label: 'Refill alerts',
    description: 'Alerts when a medication refill is coming up',
  },
  {
    key: 'notify_appointment_reminders',
    label: 'Appointment reminders',
    description: 'Reminders before upcoming appointments',
  },
  {
    key: 'notify_bill_alerts',
    label: 'Bill alerts',
    description: 'Alerts for overdue or upcoming bills',
  },
  {
    key: 'notify_checkin_reminder',
    label: 'Evening check-in reminder',
    description: 'A reminder after 5pm to complete the daily check-in',
  },
]

export function NotificationsForm({ initialPrefs }: Props) {
  const [prefs, setPrefs] = useState<Prefs>(initialPrefs)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function toggle(key: keyof Prefs) {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    startTransition(async () => {
      const res = await updateNotificationPreferences(prefs)
      if (res.error) {
        setError(res.error)
        return
      }
      setSuccess('Notification preferences saved.')
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {NOTIFICATION_ITEMS.map((item) => (
          <div key={item.key} className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#1A2E22]">{item.label}</p>
              <p className="mt-0.5 text-xs text-[#8A9A8D]">{item.description}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={item.label}
              aria-checked={prefs[item.key]}
              onClick={() => toggle(item.key)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#7BAE8A] focus:ring-offset-2 ${
                prefs[item.key] ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  prefs[item.key] ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">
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
        disabled={isPending}
        className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-[#4A7A5C] disabled:opacity-60"
      >
        {isPending ? 'Saving...' : 'Save preferences'}
      </button>
    </form>
  )
}
