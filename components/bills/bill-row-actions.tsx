'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { deleteBill, updateBillStatus } from '@/app/actions/bill'

type Props = {
  billId: string
  status: string
}

export function BillRowActions({ billId, status }: Props) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const isPaid = status === 'paid'
  const canMarkPaid = status === 'due' || status === 'overdue'

  function handleMarkPaid() {
    setError(null)
    const paidDate = new Date().toISOString().slice(0, 10)
    startTransition(async () => {
      const result = await updateBillStatus({
        billId,
        status: 'paid',
        paidDate,
      })
      if (result?.error) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  function handleMarkDue() {
    setError(null)
    startTransition(async () => {
      const result = await updateBillStatus({
        billId,
        status: 'due',
        paidDate: '',
      })
      if (result?.error) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  function handleDelete() {
    if (!window.confirm('Delete this bill? This cannot be undone.')) return
    setError(null)
    startTransition(async () => {
      const result = await deleteBill(billId)
      if (result?.error) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {error && <p className="max-w-[200px] text-right text-xs text-[#9b4336]">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {canMarkPaid && (
          <button
            type="button"
            onClick={handleMarkPaid}
            disabled={isPending}
            className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6a9e7a] disabled:opacity-60"
          >
            Mark as Paid
          </button>
        )}
        {isPaid && (
          <button
            type="button"
            onClick={handleMarkDue}
            disabled={isPending}
            className="rounded-lg border border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] hover:bg-[#7BAE8A]/10 disabled:opacity-60"
          >
            Mark as Due
          </button>
        )}
        <button
          type="button"
          onClick={handleDelete}
          disabled={isPending}
          className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] disabled:opacity-60"
        >
          Delete
        </button>
      </div>
    </div>
  )
}
