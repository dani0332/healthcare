'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes } from '@/lib/routes';
import { useChangePasswordMutation } from '@/store/api/authApi';
import { useAppDispatch } from '@/store/hooks';
import { authSlice } from '@/store/slices/authSlice';

export function PasswordForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const inputClass = 'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]';

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    try {
      const result = await changePassword({ currentPassword, newPassword }).unwrap();
      setMessage({ type: 'success', text: result.message ?? 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'status' in error && error.status === 401) {
        dispatch(authSlice.actions.clearSession());
        toast.warning('Your session expired. Please sign in again to change your password.');
        router.replace(`${authRoutes.userLogin}?expired=1`);
        return;
      }

      setMessage({ type: 'error', text: getApiErrorMessage(error, 'Could not update password.') });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div><label className={labelClass} htmlFor="current-password">Current password</label><input id="current-password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} placeholder="Enter current password" autoComplete="current-password" disabled={isLoading} /></div>
      <div><label className={labelClass} htmlFor="new-password">New password</label><input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} placeholder="At least 12 characters" autoComplete="new-password" disabled={isLoading} /></div>
      <div><label className={labelClass} htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} placeholder="Repeat new password" autoComplete="new-password" disabled={isLoading} /></div>
      {message ? <p className={`rounded-lg border px-3 py-2 text-sm ${message.type === 'error' ? 'border-[#c45c4a]/30 bg-[#fdf4f2] text-[#7a3d32]' : 'border-[#3B6B4E]/35 bg-[#EBF4EE] text-[#2d5c3d]'}`}>{message.text}</p> : null}
      <button type="submit" disabled={isLoading || !currentPassword || !newPassword || !confirmPassword} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25 disabled:opacity-60">{isLoading ? 'Updating...' : 'Update password'}</button>
    </form>
  );
}
