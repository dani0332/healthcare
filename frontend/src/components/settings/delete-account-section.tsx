'use client';

import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { useCancelAccountDeletionMutation, useGetAccountDeletionStatusQuery, useScheduleAccountDeletionMutation } from '@/store/api/usersApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';

function formatDeletionDateTime(value: string, timeZone: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const options: Intl.DateTimeFormatOptions = {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  };

  try {
    return new Intl.DateTimeFormat(undefined, options).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(date);
  }
}

export function DeleteAccountSection() {
  const user = useAppSelector(selectAuthUser);
  const { data } = useGetAccountDeletionStatusQuery();
  const [schedule, scheduleState] = useScheduleAccountDeletionMutation();
  const [cancel, cancelState] = useCancelAccountDeletionMutation();
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [browserTimezone, setBrowserTimezone] = useState('UTC');
  const busy = scheduleState.isLoading || cancelState.isLoading;

  useEffect(() => {
    if (user?.timezone) return;
    setBrowserTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  }, [user?.timezone]);

  // Escape closes the confirmation. Nothing has happened at that point, so leaving by the
  // quickest route available should keep the account.
  useEffect(() => {
    if (!showConfirm) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowConfirm(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showConfirm]);

  const closeConfirm = () => {
    setShowConfirm(false);
    setConfirmText('');
    setReason('');
    setError(null);
  };

  if (data?.isScheduled && data.deletionDueAt) {
    const deletionDateTime = formatDeletionDateTime(data.deletionDueAt, user?.timezone || browserTimezone);

    return (
      <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-6">
        <h3 className="font-display text-lg font-medium text-[#7a3d32]">Account Deletion Scheduled</h3>
        <p className="mt-2 text-sm text-[#7a3d32]">We’re sorry to see you go. Your account and all its information will be permanently deleted on <strong>{deletionDateTime}</strong>.</p>
        <p className="mt-2 text-sm text-[#7a3d32]">You can cancel this request any time before the deletion date.</p>
        {error ? <p className="mt-3 text-sm font-medium text-[#9b4336]">{error}</p> : null}
        <button type="button" disabled={busy} onClick={async () => { if (!window.confirm('Are you sure you want to cancel account deletion?')) return; try { await cancel().unwrap(); setError(null); } catch (e) { setError(getApiErrorMessage(e)); } }} className="mt-4 rounded-md border border-[#3B6B4E] bg-white px-5 py-2 text-sm font-semibold text-[#315C42] hover:bg-[#EBF4EE] disabled:opacity-60">{cancelState.isLoading ? 'Cancelling...' : 'Cancel deletion request'}</button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#DDE7E1] bg-white p-6">
      <h3 className="font-display text-lg font-medium text-[#1A2E22]">Delete Account</h3>
      <p className="mt-2 text-sm text-[#5C6D5F]">Permanently delete your Welluna account and all associated data. You will have a 30-day grace period to cancel before data is permanently removed.</p>
      <button type="button" onClick={() => setShowConfirm(true)} className="mt-4 rounded-md border border-[#E4B4AD] bg-white px-5 py-2 text-sm font-semibold text-[#9B4336] hover:bg-[#FDF4F2]">Delete my account</button>

      {/*
        A dialog rather than a panel opened underneath the button. The panel was easy to miss
        on a long settings page, and deleting an account holding somebody's health records is
        not something to do without being asked, in so many words, whether you are sure.
      */}
      {showConfirm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          onClick={closeConfirm}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#DDE7E1] bg-white p-6 shadow-xl"
          >
            <h2 id="delete-account-title" className="font-display text-xl text-[#1A2E22]">
              Are you sure?
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
              This schedules your Welluna account for deletion. Every care profile, medication,
              appointment, vital and document on it goes with it. You have 30 days to change your
              mind; after that it cannot be undone.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="delete-reason" className="mb-1 block text-sm font-medium text-[#1E2E28]">Reason for leaving (optional)</label>
                <textarea id="delete-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-[#DCE4DE] bg-white px-3 py-2 text-sm outline-none focus:border-[#3B6B4E]" placeholder="Help us improve Welluna..." />
              </div>
              <div>
                <label htmlFor="delete-confirm" className="mb-1 block text-sm font-medium text-[#1E2E28]">Type <strong>DELETE</strong> to confirm</label>
                <input id="delete-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="w-full rounded-lg border border-[#DCE4DE] bg-white px-3 py-2 text-sm outline-none focus:border-[#3B6B4E]" placeholder="Type DELETE here" />
              </div>
              {error ? <p className="text-sm font-medium text-[#9b4336]">{error}</p> : null}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy || confirmText !== 'DELETE'}
                  onClick={async () => { try { await schedule({ reason }).unwrap(); closeConfirm(); } catch (e) { setError(getApiErrorMessage(e)); } }}
                  className="rounded-md bg-[#9B4336] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {scheduleState.isLoading ? 'Scheduling...' : 'Yes, delete my account'}
                </button>
                <button type="button" onClick={closeConfirm} className="rounded-md border border-[#DCE4DE] bg-white px-5 py-2 text-sm font-semibold text-[#5C6D5F]">
                  Keep my account
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
