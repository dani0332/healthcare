'use client'

import type { FormEvent } from 'react'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createBill } from '@/app/actions/bill'

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'insurance', label: 'Insurance' },
  { value: 'prescription', label: 'Prescription' },
  { value: 'utility', label: 'Utility' },
  { value: 'medical', label: 'Medical' },
  { value: 'subscription', label: 'Subscription' },
  { value: 'other', label: 'Other' },
]

const RECURRENCES: { value: string; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'annually', label: 'Annually' },
]

type Props = {
  profileId: string
}

export function BillForm({ profileId }: Props) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [category, setCategory] = useState('utility')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurrence, setRecurrence] = useState('monthly')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const fieldClass =
    'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await createBill({
        profileId,
        name,
        category,
        amount,
        dueDate,
        isRecurring,
        recurrence,
        notes,
      })
      if (result?.error) {
        setError(result.error)
        return
      }
      setName('')
      setAmount('')
      setDueDate('')
      setIsRecurring(false)
      setRecurrence('monthly')
      setNotes('')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="bill-name">
          Bill name <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="bill-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={fieldClass}
          placeholder="e.g. Medicare Part B, Electric bill"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="bill-category">
            Category <span className="text-[#b85a2c]">*</span>
          </label>
          <select
            id="bill-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={fieldClass}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="bill-amount">
            Amount (optional)
          </label>
          <input
            id="bill-amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={fieldClass}
            placeholder="0.00"
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="bill-due">
          Due date <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="bill-due"
          type="date"
          required
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className={fieldClass}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#7BAE8A]/25 bg-[#7BAE8A]/[0.06] px-4 py-3">
        <input
          id="bill-recurring"
          type="checkbox"
          checked={isRecurring}
          onChange={(e) => setIsRecurring(e.target.checked)}
          className="size-4 rounded border-[#7BAE8A] text-[#7BAE8A] focus:ring-[#7BAE8A]"
        />
        <label htmlFor="bill-recurring" className="text-sm font-medium text-[#2d4a38]">
          Recurring bill
        </label>
      </div>

      {isRecurring && (
        <div>
          <label className={labelClass} htmlFor="bill-recurrence">
            Recurrence <span className="text-[#b85a2c]">*</span>
          </label>
          <select
            id="bill-recurrence"
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value)}
            className={fieldClass}
          >
            {RECURRENCES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="bill-notes">
          Notes
        </label>
        <textarea
          id="bill-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${fieldClass} resize-y`}
          placeholder="Optional reminders or account numbers (avoid sensitive data when possible)."
        />
      </div>

      <div className="border-t border-[#7BAE8A]/20 pt-5">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
              Saving…
            </span>
          ) : (
            'Add bill'
          )}
        </button>
      </div>
    </form>
  )
}
