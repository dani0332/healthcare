'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { SubscriptionSection } from '@/components/subscription/subscription-section';
import { escapePrintableHtml, openPrintablePdf } from '@/lib/pdf-export';
import { authRoutes, profileRoutes, reportRoutes } from '@/lib/routes';
import { useDeleteProfileMutation, useGetProfilesQuery } from '@/store/api/profilesApi';
import { useExportMyDataMutation, useUpdateMeMutation, useUpdateUserPreferencesMutation } from '@/store/api/usersApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { authSlice, selectAuthUser } from '@/store/slices/authSlice';
import { DeleteAccountSection } from './delete-account-section';
import { NotificationsForm } from './notifications-form';
import { PasswordForm } from './password-form';

const cardClass = 'rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm';

function normalizeProfileConfirmation(value: string | null | undefined) {
  return value?.trim().replace(/\s+/g, ' ').toLowerCase() ?? '';
}

export function SettingsOverview() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const { data: profiles = [] } = useGetProfilesQuery();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [updateMe, updateState] = useUpdateMeMutation();
  const [updatePreferences, preferenceState] = useUpdateUserPreferencesMutation();
  const [deleteProfile, deleteProfileState] = useDeleteProfileMutation();
  const [exportMyData, exportState] = useExportMyDataMutation();
  const [showModeDialog, setShowModeDialog] = useState(false);
  const [pendingDeleteProfile, setPendingDeleteProfile] = useState<{ id: string; name: string } | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const initials = useMemo(() => {
    const source = user?.fullName?.trim() || user?.email || '';
    return source.split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  }, [user]);
  const deleteConfirmationMatches = pendingDeleteProfile
    ? normalizeProfileConfirmation(deleteConfirmation) === normalizeProfileConfirmation(pendingDeleteProfile.name)
    : false;

  useEffect(() => setFullName(user?.fullName ?? ''), [user?.fullName]);

  async function saveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateMe({ fullName: fullName.trim() }).unwrap();
      toast.success('Name updated successfully.');
    } catch {
      toast.error('Could not update your name.');
    }
  }

  function openDeleteProfileModal(profileId: string, profileName: string) {
    setPendingDeleteProfile({ id: profileId, name: profileName });
    setDeleteConfirmation('');
  }

  function closeDeleteProfileModal() {
    if (deleteProfileState.isLoading) return;
    setPendingDeleteProfile(null);
    setDeleteConfirmation('');
  }

  async function handleDeleteProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingDeleteProfile) return;
    if (!deleteConfirmationMatches) {
      toast.error('Profile name did not match. Nothing was deleted.');
      return;
    }

    const profileToDelete = pendingDeleteProfile;
    try {
      await deleteProfile(profileToDelete.id).unwrap();
      toast.success(`${profileToDelete.name} and its associated data were deleted.`);
      setPendingDeleteProfile(null);
      setDeleteConfirmation('');
    } catch {
      toast.error('Could not delete this care profile.');
    }
  }

  async function handleDataExport() {
    try {
      const data = await exportMyData().unwrap();
      const generatedAt = new Date().toLocaleString();
      const opened = openPrintablePdf({
        title: 'Welluna data export',
        heading: 'Welluna data export',
        meta: `Generated ${generatedAt}`,
        bodyHtml: `<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.55 Consolas,Monaco,monospace;border:1px solid #e8e0d8;background:#fbf8f4;padding:14px;">${escapePrintableHtml(JSON.stringify(data, null, 2))}</pre>`,
      });
      if (!opened) {
        throw new Error('Please allow pop-ups for this site to export your data PDF.');
      }

      toast.success('Your data export PDF is ready.');
    } catch {
      toast.error('Could not export your data. Please try again.');
    }
  }

  return (
    <main className="-mx-4 -my-6 min-h-full bg-[#F3EEE8] px-4 pb-12 pt-6 sm:-mx-6 sm:px-6 sm:pb-16 sm:pt-8 lg:-mx-6">
      <div className="mx-auto w-full max-w-none">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
          <h1 className="font-display mt-2 text-3xl font-medium text-[#1A2E22]">Settings</h1>
          <p className="mt-1 text-sm text-[#5C6D5F]">Manage your account, security, and notification preferences.</p>
          <Link href="/pricing" className="mt-2 inline-flex text-sm text-[#3B6B4E] underline underline-offset-2 hover:text-[#315C42]">View all plans →</Link>
        </div>

        <div className="space-y-6">
          <SubscriptionSection />

          <section className={cardClass}>
            <h2 className="font-display text-xl text-[#1A2E22]">Account</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">Update your display name and view your account details.</p>
            <div className="mt-6 space-y-6">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#1A2E22] text-lg font-semibold text-[#3B6B4E]">{initials}</div>
                <div><p className="text-sm font-medium text-[#1A2E22]">{user?.fullName || user?.email}</p><p className="text-sm text-[#8A9A8D]">{user?.email}</p><p className="mt-1 text-xs text-[#8A9A8D]">Signed in with email</p></div>
              </div>
              <form onSubmit={saveName} className="space-y-4">
                <div><label htmlFor="settings-name" className="mb-1 block text-sm font-medium text-[#2d4a38]">Display name</label><input id="settings-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/30" placeholder="Your full name" /></div>
                <div><label htmlFor="settings-email" className="mb-1 block text-sm font-medium text-[#2d4a38]">Email address</label><input id="settings-email" value={user?.email ?? ''} disabled className="w-full cursor-not-allowed rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] opacity-60" /><p className="mt-1 text-xs text-[#8A9A8D]">Contact support to change your email address.</p></div>
                <button type="submit" disabled={updateState.isLoading || fullName.trim() === user?.fullName?.trim()} className="rounded-full bg-[#3B6B4E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#315C42] disabled:opacity-60">{updateState.isLoading ? 'Saving...' : 'Save name'}</button>
              </form>

              <div className="border-t border-[#E8E0D8] pt-6">
                <h3 className="font-display text-lg text-[#1A2E22]">Care Profiles</h3>
                <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Who are you managing care for?</p><p className="mt-2 text-sm font-medium text-[#1A2E22]">{user?.preferences?.mode === 'self' ? 'My Health' : 'Someone I care for'}</p></div>
                <div className="mt-4 flex flex-wrap gap-2"><Link href={profileRoutes.create} className="rounded-xl border border-[#3B6B4E]/40 bg-white px-4 py-2 text-sm font-semibold text-[#315C42] hover:bg-[#EBF4EE]">+ Add a care profile</Link></div>
                {profiles.length ? <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Your profiles</p><ul className="mt-3 divide-y divide-[#E8E0D8]">{profiles.map((profile) => { const isOwner = profile.ownerId === user?.id; return <li key={profile.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><span className="block text-sm font-medium text-[#1A2E22]">{profile.fullName}</span>{!isOwner ? <span className="text-xs text-[#8A9A8D]">Shared with you</span> : null}</div><div className="flex items-center gap-3">{isOwner ? <><Link href={profileRoutes.edit(profile.id)} className="text-xs font-medium text-[#315C42] underline underline-offset-2 hover:text-[#315C42]">Edit</Link><button type="button" disabled={deleteProfileState.isLoading} onClick={() => openDeleteProfileModal(profile.id, profile.fullName)} className="text-xs font-medium text-[#9B4336] underline underline-offset-2 hover:text-[#7A3D32] disabled:opacity-50">Delete</button></> : <Link href={profileRoutes.detail(profile.id)} className="text-xs font-medium text-[#315C42] underline underline-offset-2 hover:text-[#315C42]">View</Link>}</div></li>; })}</ul></div> : null}
                <button type="button" onClick={() => setShowModeDialog(true)} className="mt-4 text-sm font-medium text-[#315C42] underline-offset-2 hover:underline">Change who you're managing care for</button>
                {showModeDialog ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"><div role="dialog" aria-modal="true" aria-labelledby="care-mode-title" className="w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-xl"><h4 id="care-mode-title" className="font-display text-xl text-[#1A2E22]">Change care mode</h4><p className="mt-2 text-sm text-[#5C6D5F]">Switching your primary mode won't affect your existing profiles.</p><div className="mt-5 flex gap-2"><button type="button" onClick={() => setShowModeDialog(false)} className="flex-1 rounded-xl border border-[#E8E0D8] px-4 py-2 text-sm font-semibold text-[#5C6D5F]">Cancel</button><button type="button" disabled={preferenceState.isLoading} onClick={async () => { try { const updated = await updatePreferences({ mode: user?.preferences?.mode === 'self' ? 'caregiver' : 'self' }).unwrap(); if (user) dispatch(authSlice.actions.setSession({ ...user, preferences: updated })); setShowModeDialog(false); toast.success('Care mode updated.'); } catch { toast.error('Could not update care mode.'); } }} className="flex-1 rounded-xl bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{preferenceState.isLoading ? 'Saving...' : `Switch to ${user?.preferences?.mode === 'self' ? 'caregiver' : 'my health'}`}</button></div></div></div> : null}
              </div>
            </div>
          </section>

          <section className={cardClass}>
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Export Data</p>
            <p className="mb-4 text-sm text-[#5C6D5F]">Export a PDF copy of your account and owned care-profile data. Passwords, authentication secrets, session tokens, and invitation tokens are never included.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={exportState.isLoading} onClick={() => void handleDataExport()} className="inline-flex items-center gap-2 rounded-2xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#315C42] disabled:opacity-60">{exportState.isLoading ? 'Preparing export...' : 'Export Data'}</button>
              <Link href={reportRoutes.list} className="inline-flex items-center gap-2 rounded-2xl border border-[#3B6B4E] bg-white px-5 py-2.5 text-sm font-semibold text-[#315C42] hover:bg-[#EBF4EE]">Open printable health report</Link>
            </div>
          </section>

          <section className={cardClass}>
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Audit Log</p>
            <p className="mb-4 text-sm text-[#5C6D5F]">
              View a complete record of all actions taken in your account including data access, changes, and deletions.
            </p>
            <Link
              href="/audit-log"
              className="inline-flex items-center gap-2 rounded-2xl border border-[#3B6B4E] bg-white px-5 py-2.5 text-sm font-semibold text-[#315C42] transition hover:bg-[#EBF4EE]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M14 2v6h6M16 13H8M16 17H8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              View audit log
            </Link>
          </section>

          <section className={cardClass}><h2 className="font-display text-xl text-[#1A2E22]">Password</h2><p className="mt-1 text-sm text-[#5C6D5F]">Change your password. You will need your current password to make changes.</p><div className="mt-6"><PasswordForm /></div></section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg text-[#1A2E22]">Two-factor authentication</h2><p className="mt-1 text-sm text-[#5C6D5F]">Add an extra layer of security by requiring a verification code when you sign in.</p>
            <div className="mt-4 flex items-center justify-between gap-4"><div><p className="text-sm font-medium text-[#1A2E22]">Two-factor authentication is {user?.mfaEnabled ? 'enabled' : 'disabled'}</p><p className="mt-0.5 text-xs text-[#5C6D5F]">{user?.mfaEnabled ? 'Your account is protected with an authenticator app.' : 'Protect your account with an authenticator app.'}</p></div><Link href={`${authRoutes.userMfa}?from=settings`} className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-4 py-2 text-sm font-medium text-[#1A2E22] hover:border-[#3B6B4E] hover:bg-white">{user?.mfaEnabled ? 'Manage' : 'Enable'}</Link></div>
          </section>

          <section className={cardClass}><h2 className="font-display text-xl text-[#1A2E22]">Notifications</h2><p className="mt-1 text-sm text-[#5C6D5F]">Choose what you want to be reminded about.</p><div className="mt-6"><NotificationsForm /></div></section>

          <section className={cardClass}><p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Danger Zone</p><DeleteAccountSection /></section>
        </div>
      </div>
      {pendingDeleteProfile ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/45 p-4">
          <form
            onSubmit={handleDeleteProfile}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-profile-title"
            aria-describedby="delete-profile-description"
            className="w-full max-w-lg rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-2xl"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9B4336]">Delete care profile</p>
            <h2 id="delete-profile-title" className="font-display mt-2 text-2xl text-[#1A2E22]">
              Delete {pendingDeleteProfile.name}?
            </h2>
            <p id="delete-profile-description" className="mt-3 text-sm leading-6 text-[#5C6D5F]">
              This permanently deletes this care profile and its associated data. Type the profile name below to confirm.
            </p>
            <label htmlFor="delete-profile-confirmation" className="mt-5 block text-sm font-semibold text-[#2D4A38]">
              Type "{pendingDeleteProfile.name}"
            </label>
            <input
              id="delete-profile-confirmation"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              autoFocus
              className="mt-2 w-full rounded-xl border border-[#D8CFC4] bg-white px-4 py-3 text-sm text-[#1A2E22] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/25"
            />
            {deleteConfirmation && !deleteConfirmationMatches ? (
              <p className="mt-2 text-xs font-medium text-[#9B4336]">Profile name does not match.</p>
            ) : null}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeDeleteProfileModal}
                disabled={deleteProfileState.isLoading}
                className="rounded-full border border-[#E8E0D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7F2EC] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!deleteConfirmationMatches || deleteProfileState.isLoading}
                className="rounded-full bg-[#9B4336] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A3D32] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteProfileState.isLoading ? 'Deleting...' : 'Delete profile'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </main>
  );
}
