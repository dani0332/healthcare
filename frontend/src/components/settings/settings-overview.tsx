'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatDisplayDate } from '@/lib/date';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { auditRoutes, authRoutes, profileRoutes, reportRoutes } from '@/lib/routes';
import { SubscriptionSection } from '@/components/subscription/subscription-section';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useUpdateMeMutation } from '@/store/api/usersApi';
import { NotificationsForm } from './notifications-form';

export function SettingsOverview() {
  const user = useAppSelector(selectAuthUser);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [updateMe, updateMeState] = useUpdateMeMutation();
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();

  useEffect(() => {
    setFullName(user?.fullName ?? '');
  }, [user?.fullName]);

  const rows = useMemo(
    () => [
      { label: 'Full name', value: user?.fullName?.trim() || 'Not set' },
      { label: 'Email address', value: user?.email ?? 'Not set' },
      { label: 'Email verified', value: user?.emailVerified ? 'Yes' : 'No' },
      { label: 'Account tier', value: user?.plan ?? 'essential' },
      { label: 'Credentials updated', value: formatDisplayDate(user?.credentialsUpdatedAt ?? null) },
    ],
    [user],
  );

  async function handleAccountSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      toast.error('Please enter your full name.');
      return;
    }

    try {
      const updated = await updateMe({ fullName: trimmed }).unwrap();
      setFullName(updated.fullName ?? '');
      toast.success('Account details updated.');
    } catch {
      toast.error('Could not update account details.');
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Account details</p>
        <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Signed-in account summary
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {rows.map((row) => (
            <div key={row.label} className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{row.label}</p>
              <p className="mt-2 text-base font-semibold text-[#1a2e22]">{row.value}</p>
            </div>
          ))}
        </div>
      </section>

      <SubscriptionSection />

      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Account</p>
            <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
              Profile information
            </h3>
            <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
              Update your display name and keep account details recognizable for the care circle.
            </p>
          </div>

          <form onSubmit={handleAccountSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="settings-full-name">
                Full name
              </label>
              <input
                id="settings-full-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
                placeholder="Your name"
              />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Email</p>
              <p className="mt-1 text-sm font-medium text-[#1A2E22]">{user?.email ?? 'Not set'}</p>
            </div>
            <button
              type="submit"
              disabled={updateMeState.isLoading}
              className="rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60"
            >
              {updateMeState.isLoading ? 'Saving...' : 'Save account'}
            </button>
          </form>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Care profiles</p>
            <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
              People you care for
            </h3>
            <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
              Manage self and loved-one profiles connected to this account.
            </p>
          </div>
          <Link
            href={profileRoutes.create}
            className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
          >
            Add profile
          </Link>
        </div>

        <div className="mt-5 space-y-3">
          {isProfilesLoading ? (
            <p className="text-sm text-[#5C6D5F]">Loading care profiles...</p>
          ) : profiles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-5">
              <p className="text-sm text-[#5C6D5F]">No care profiles yet.</p>
              <Link href={profileRoutes.create} className="mt-3 inline-flex text-sm font-semibold text-[#4A7A5C] hover:underline">
                Create first profile
              </Link>
            </div>
          ) : (
            profiles.map((profile) => (
              <div key={profile.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E0D8] bg-[#fbf8f4] px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#1A2E22]">{profile.fullName}</p>
                  <p className="mt-0.5 text-xs text-[#5C6D5F]">{profile.isSelf ? 'Self profile' : `${profile.relationship} profile`}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={profileRoutes.detail(profile.id)} className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8]">
                    View
                  </Link>
                  <Link href={profileRoutes.edit(profile.id)} className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8]">
                    Edit
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Notifications</p>
        <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Reminder preferences
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#5c6d5f]">
          Choose which care reminders WellunaCare should send for medications, refills, appointments, bills, and check-ins.
        </p>
        <div className="mt-6">
          <NotificationsForm />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Security</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Login protection
          </h3>
          <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
            Keep your password current to protect the account and session cookies.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={authRoutes.userForgotPassword}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              Reset password
            </Link>
            <Link
              href={`${authRoutes.userMfa}?from=settings`}
              className="rounded-full border border-[#e6ddd3] bg-white px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              {user?.mfaEnabled ? 'Manage MFA' : 'Enable MFA'}
            </Link>
          </div>
        </article>

        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-[#fdfaf7] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Session</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Protected by idle timeout
          </h3>
          <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
            Your session signs out automatically after 30 minutes of inactivity. Move the mouse or type to keep it alive.
          </p>
          <ul className="mt-5 space-y-3 text-sm leading-6 text-[#5c6d5f]">
            <li className="rounded-2xl bg-white px-4 py-3">HTTP-only cookies stay off the JavaScript layer.</li>
            <li className="rounded-2xl bg-white px-4 py-3">Any activity keeps your session active while you are using the app.</li>
            <li className="rounded-2xl bg-white px-4 py-3">Sign out is always available from the main navigation.</li>
          </ul>
        </article>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Data Export</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            HIPAA right of access
          </h3>
          <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
            Downloadable health reports should include care profiles, medications, vitals, appointments, documents, contacts, and care circle details.
          </p>
          <Link
            href={reportRoutes.list}
            className="mt-5 inline-flex rounded-full border border-[#7BAE8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
          >
            Export my data
          </Link>
        </article>

        <article className="rounded-[1.75rem] border border-[#c45c4a]/25 bg-[#fffafa] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9b4336]">Danger Zone</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Account deletion
          </h3>
          <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
            Account deletion requires a protected retention workflow so audit and medical record obligations remain intact.
          </p>
          <p className="mt-4 rounded-2xl border border-[#c45c4a]/20 bg-white px-4 py-3 text-sm text-[#7a3d32]">
            Backend deletion scheduling is not enabled yet. Keep this visible until the deletion workflow is wired to the API.
          </p>
        </article>
      </section>

      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Audit Log</p>
        <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Account action history
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#5c6d5f]">
          Review account activity, record changes, and security events retained for HIPAA-aligned audit requirements.
        </p>
        <Link
          href={auditRoutes.list}
          className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
        >
          View audit log
        </Link>
      </section>
    </div>
  );
}
