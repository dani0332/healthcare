'use client'

import { useState, useTransition } from 'react'
import {
  scheduleAccountDeletion,
  cancelAccountDeletion,
} from '@/app/actions/delete-account'

type Props = {
  isScheduled: boolean
  deletionDueAt: string | null
}

export function DeleteAccountSection({ isScheduled, deletionDueAt }: Props) {
  const [showConfirm, setShowConfirm] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  function handleSchedule() {
    if (confirmText !== 'DELETE') {
      setError('Please type DELETE to confirm.')
      return
    }
    setError(null)
    startTransition(async () => {
      const res = await scheduleAccountDeletion(reason)
      if (res.error) { setError(res.error); return }
      setShowConfirm(false)
      setConfirmText('')
      setReason('')
    })
  }

  function handleCancel() {
    if (!window.confirm('Are you sure you want to cancel account deletion?')) return
    startTransition(async () => {
      const res = await cancelAccountDeletion()
      if (res.error) setError(res.error)
    })
  }

  if (isScheduled && deletionDueAt) {
    return (
      <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-6">
        <h3 className="font-display text-lg font-medium text-[#7a3d32]">
          Account Deletion Scheduled
        </h3>
        <p className="mt-2 text-sm text-[#7a3d32]">
          Your account is scheduled for permanent deletion on{' '}
          <strong>{formatDate(deletionDueAt)}</strong>. All your data including
          care profiles, medications, vitals, documents, and health records will
          be permanently deleted.
        </p>
        <p className="mt-2 text-sm text-[#7a3d32]">
          You can cancel this request any time before the deletion date.
        </p>
        {error ? (
          <p className="mt-3 text-sm font-medium text-[#9b4336]" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={handleCancel}
          disabled={isPending}
          className="mt-4 rounded-full border border-[#7BAE8A] bg-white px-5 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE] disabled:opacity-60"
        >
          {isPending ? 'Cancelling...' : 'Cancel deletion request'}
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
      <h3 className="font-display text-lg font-medium text-[#1A2E22]">
        Delete Account
      </h3>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        Permanently delete your KinCare account and all associated data. This
        includes all care profiles, medications, vitals, documents, and health
        records. You will have a 30-day grace period to cancel before data is
        permanently removed.
      </p>

      {!showConfirm ? (
        <button
          type="button"
          onClick={() => setShowConfirm(true)}
          className="mt-4 rounded-full border border-[#c45c4a]/40 bg-white px-5 py-2 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2]"
        >
          Delete my account
        </button>
      ) : (
        <div className="mt-5 space-y-4 rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-5">
          <p className="text-sm font-semibold text-[#7a3d32]">
            ⚠ This action cannot be undone after 30 days.
          </p>

          <div>
            <label
              htmlFor="delete-reason"
              className="mb-1 block text-sm font-medium text-[#7a3d32]"
            >
              Reason for leaving (optional)
            </label>
            <textarea
              id="delete-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-[#c45c4a]/30 bg-white px-3 py-2 text-sm text-[#1a2e22] outline-none focus:border-[#c45c4a] focus:ring-2 focus:ring-[#c45c4a]/20"
              placeholder="Help us improve KinCare..."
              disabled={isPending}
            />
          </div>

          <div>
            <label
              htmlFor="delete-confirm"
              className="mb-1 block text-sm font-medium text-[#7a3d32]"
            >
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              id="delete-confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full rounded-lg border border-[#c45c4a]/30 bg-white px-3 py-2 text-sm text-[#1a2e22] outline-none focus:border-[#c45c4a] focus:ring-2 focus:ring-[#c45c4a]/20"
              placeholder="Type DELETE here"
              disabled={isPending}
            />
          </div>

          {error ? (
            <p className="text-sm font-medium text-[#9b4336]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleSchedule}
              disabled={isPending || confirmText !== 'DELETE'}
              className="rounded-full bg-[#9b4336] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#7a3d32] disabled:opacity-50"
            >
              {isPending ? 'Scheduling...' : 'Schedule deletion'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowConfirm(false)
                setConfirmText('')
                setReason('')
                setError(null)
              }}
              disabled={isPending}
              className="rounded-full border border-[#E8E0D8] bg-white px-5 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
