'use client';

import { useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { useCancelAccountDeletionMutation, useGetAccountDeletionStatusQuery, useScheduleAccountDeletionMutation } from '@/store/api/usersApi';

export function DeleteAccountSection() {
  const { data } = useGetAccountDeletionStatusQuery();
  const [schedule, scheduleState] = useScheduleAccountDeletionMutation();
  const [cancel, cancelState] = useCancelAccountDeletionMutation();
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const busy = scheduleState.isLoading || cancelState.isLoading;

  if (data?.isScheduled && data.deletionDueAt) {
    return (
      <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-6">
        <h3 className="font-display text-lg font-medium text-[#7a3d32]">Account Deletion Scheduled</h3>
        <p className="mt-2 text-sm text-[#7a3d32]">Your account is scheduled for permanent deletion on <strong>{new Date(data.deletionDueAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</strong>. All care profiles and health records will be permanently deleted.</p>
        <p className="mt-2 text-sm text-[#7a3d32]">You can cancel this request any time before the deletion date.</p>
        {error ? <p className="mt-3 text-sm font-medium text-[#9b4336]">{error}</p> : null}
        <button type="button" disabled={busy} onClick={async () => { if (!window.confirm('Are you sure you want to cancel account deletion?')) return; try { await cancel().unwrap(); setError(null); } catch (e) { setError(getApiErrorMessage(e)); } }} className="mt-4 rounded-full border border-[#7BAE8A] bg-white px-5 py-2 text-sm font-semibold text-[#45785A] hover:bg-[#EBF4EE] disabled:opacity-60">{cancelState.isLoading ? 'Cancelling...' : 'Cancel deletion request'}</button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
      <h3 className="font-display text-lg font-medium text-[#1A2E22]">Delete Account</h3>
      <p className="mt-2 text-sm text-[#5C6D5F]">Permanently delete your WellunaCare account and all associated data. You will have a 30-day grace period to cancel before data is permanently removed.</p>
      {!showConfirm ? <button type="button" onClick={() => setShowConfirm(true)} className="mt-4 rounded-full border border-[#c45c4a]/40 bg-white px-5 py-2 text-sm font-semibold text-[#9b4336] hover:bg-[#fdf4f2]">Delete my account</button> : (
        <div className="mt-5 space-y-4 rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-5">
          <p className="text-sm font-semibold text-[#7a3d32]">This action cannot be undone after 30 days.</p>
          <div><label htmlFor="delete-reason" className="mb-1 block text-sm font-medium text-[#7a3d32]">Reason for leaving (optional)</label><textarea id="delete-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-[#c45c4a]/30 bg-white px-3 py-2 text-sm outline-none" placeholder="Help us improve WellunaCare..." /></div>
          <div><label htmlFor="delete-confirm" className="mb-1 block text-sm font-medium text-[#7a3d32]">Type <strong>DELETE</strong> to confirm</label><input id="delete-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="w-full rounded-lg border border-[#c45c4a]/30 bg-white px-3 py-2 text-sm outline-none" placeholder="Type DELETE here" /></div>
          {error ? <p className="text-sm font-medium text-[#9b4336]">{error}</p> : null}
          <div className="flex gap-3"><button type="button" disabled={busy || confirmText !== 'DELETE'} onClick={async () => { try { await schedule({ reason }).unwrap(); setShowConfirm(false); setError(null); } catch (e) { setError(getApiErrorMessage(e)); } }} className="rounded-full bg-[#9b4336] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{scheduleState.isLoading ? 'Scheduling...' : 'Schedule deletion'}</button><button type="button" onClick={() => { setShowConfirm(false); setConfirmText(''); setReason(''); setError(null); }} className="rounded-full border border-[#E8E0D8] bg-white px-5 py-2 text-sm font-semibold text-[#5C6D5F]">Cancel</button></div>
        </div>
      )}
    </div>
  );
}
