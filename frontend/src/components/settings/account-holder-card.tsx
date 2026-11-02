'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { isDisposableEmailDomain, DISPOSABLE_EMAIL_MESSAGE } from '@/lib/disposable-email';
import { useConfirmEmailChangeMutation, useRequestEmailChangeMutation } from '@/store/api/authApi';
import { useUpdateMeMutation } from '@/store/api/usersApi';
import type { AuthUser } from '@/types/auth';

const fieldClass =
  'w-full rounded-lg border border-[#DDE7E1] bg-white px-3 py-2.5 text-sm text-[#263A30] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15';
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#789087]';
const actionClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#DDE7E1] px-3 text-xs font-semibold text-[#108135] transition hover:bg-[#F3F8F4] disabled:cursor-not-allowed disabled:opacity-60';
const primaryClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#108135] px-4 text-xs font-semibold text-white transition hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-60';

/**
 * The person who owns the account, and the two things about them they can change.
 *
 * This card used to be headed "Profile Information" and showed the care recipient's name,
 * photo and date of birth next to the account holder's email address — one card describing
 * two different people, which is what made it read as the wrong information. The care
 * recipient has its own card further down; this one is only ever about the signed-in person.
 *
 * Changing the display name is an ordinary save. Changing the email is not: it is the
 * account's recovery path, so it takes the current password and a code sent to the new
 * address before anything moves.
 */
export function AccountHolderCard({ user }: { user: AuthUser | null }) {
  const [updateMe, updateState] = useUpdateMeMutation();
  const [requestEmailChange, requestState] = useRequestEmailChangeMutation();
  const [confirmEmailChange, confirmState] = useConfirmEmailChangeMutation();

  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.fullName ?? '');

  const [editingEmail, setEditingEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  // Set once a code has been sent, so the card knows to ask for the code rather than the
  // address again. Holding the address here too lets the prompt name it.
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const initials = (user?.fullName || user?.email || 'Account')
    .split(/[\s@._-]+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  async function handleSaveName() {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error('Enter your name, at least 2 characters.');
      return;
    }

    try {
      await updateMe({ fullName: trimmed }).unwrap();
      toast.success('Your name has been updated.');
      setEditingName(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update your name. Please try again.'));
    }
  }

  async function handleRequestEmail() {
    const trimmed = email.trim().toLowerCase();

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      toast.error('Enter a valid email address.');
      return;
    }
    if (trimmed === (user?.email ?? '').toLowerCase()) {
      toast.error('That is already the email on this account.');
      return;
    }
    // Caught here as well as on the server, so the person is told before they type a
    // password into the form.
    if (isDisposableEmailDomain(trimmed)) {
      toast.error(DISPOSABLE_EMAIL_MESSAGE);
      return;
    }
    if (!password) {
      toast.error('Enter your current password to confirm this change.');
      return;
    }

    try {
      await requestEmailChange({ email: trimmed, password }).unwrap();
      setPendingEmail(trimmed);
      setPassword('');
      toast.success(`We sent a 6-digit code to ${trimmed}.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not start that change. Please try again.'));
    }
  }

  async function handleConfirmEmail() {
    if (!/^\d{6}$/.test(code.trim())) {
      toast.error('Enter the 6-digit code from your new inbox.');
      return;
    }

    try {
      await confirmEmailChange({ code: code.trim() }).unwrap();
      toast.success('Your email address has been updated.');
      setEditingEmail(false);
      setPendingEmail(null);
      setEmail('');
      setCode('');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'That code did not work. Request a new one.'));
    }
  }

  function cancelEmailChange() {
    setEditingEmail(false);
    setPendingEmail(null);
    setEmail('');
    setPassword('');
    setCode('');
  }

  return (
    <section className="rounded-xl border border-[#DDE7E1] bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
        <div>
          <h2 className="text-base font-bold text-[#263A30]">Your account</h2>
          <p className="mt-1 text-xs text-[#789087]">
            The person signed in. Care recipients are managed separately, further down this page.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 border-b border-[#E7EEE9] px-5 pb-5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#E8F3EB] text-xl font-semibold text-[#108135]">
          <span>{initials}</span>
        </div>
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-[#263A30]">{user?.fullName || 'Account holder'}</h3>
          <p className="mt-1 text-sm text-[#43584B]">{user?.email}</p>
          {user?.emailVerified === false ? (
            <p className="mt-1 text-xs font-semibold text-[#8B4A24]">This address has not been verified yet.</p>
          ) : null}
        </div>
      </div>

      <div className="divide-y divide-[#E7EEE9]">
        <div className="px-5 py-4">
          {editingName ? (
            <div className="space-y-3">
              <div>
                <label className={labelClass} htmlFor="account-display-name">
                  Display name
                </label>
                <input
                  id="account-display-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={fieldClass}
                  placeholder="Alex Morgan"
                  autoComplete="name"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleSaveName} disabled={updateState.isLoading} className={primaryClass}>
                  {updateState.isLoading ? 'Saving...' : 'Save name'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setName(user?.fullName ?? '');
                    setEditingName(false);
                  }}
                  className={actionClass}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-[#43584B]">Display name</span>
              <span className="flex items-center gap-3">
                <span className="font-medium text-[#263A30]">{user?.fullName || 'Not set'}</span>
                <button type="button" onClick={() => setEditingName(true)} className={actionClass}>
                  Change
                </button>
              </span>
            </div>
          )}
        </div>

        <div className="px-5 py-4">
          {editingEmail ? (
            <div className="space-y-3">
              {pendingEmail ? (
                <>
                  <p className="text-sm leading-6 text-[#43584B]">
                    Enter the 6-digit code we sent to <span className="font-semibold text-[#263A30]">{pendingEmail}</span>.
                    Your email will not change until you do.
                  </p>
                  <div>
                    <label className={labelClass} htmlFor="account-email-code">
                      Verification code
                    </label>
                    <input
                      id="account-email-code"
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      className={`${fieldClass} max-w-[10rem] tracking-[0.3em]`}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={handleConfirmEmail} disabled={confirmState.isLoading} className={primaryClass}>
                      {confirmState.isLoading ? 'Confirming...' : 'Confirm new email'}
                    </button>
                    <button type="button" onClick={cancelEmailChange} className={actionClass}>
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className={labelClass} htmlFor="account-new-email">
                      New email address
                    </label>
                    <input
                      id="account-new-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className={fieldClass}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="account-email-password">
                      Current password
                    </label>
                    <input
                      id="account-email-password"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={fieldClass}
                      autoComplete="current-password"
                    />
                    {/* Said plainly, because being asked for a password mid-form otherwise
                        looks like something has gone wrong. */}
                    <p className="mt-1.5 text-xs leading-5 text-[#789087]">
                      Your email is how you recover this account, so we ask for your password before changing it. We
                      will send a code to the new address to confirm you can read mail there.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={handleRequestEmail} disabled={requestState.isLoading} className={primaryClass}>
                      {requestState.isLoading ? 'Sending code...' : 'Send verification code'}
                    </button>
                    <button type="button" onClick={cancelEmailChange} className={actionClass}>
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-[#43584B]">Email address</span>
              <span className="flex items-center gap-3">
                <span className="min-w-0 truncate font-medium text-[#263A30]">{user?.email}</span>
                <button type="button" onClick={() => setEditingEmail(true)} className={actionClass}>
                  Change
                </button>
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
