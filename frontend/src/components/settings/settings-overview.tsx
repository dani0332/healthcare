'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { formatDisplayDate } from '@/lib/date';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { auditRoutes, authRoutes } from '@/lib/routes';
import { SubscriptionSection } from '@/components/subscription/subscription-section';
import { NotificationsForm } from './notifications-form';

export function SettingsOverview() {
  const user = useAppSelector(selectAuthUser);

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
