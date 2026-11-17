'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGetMeQuery, useGetUserPreferencesQuery, useUpdateUserPreferencesMutation } from '@/store/api/usersApi';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import { authRoutes, circleRoutes, profileRoutes } from '@/lib/routes';
import { TimezoneRow } from './timezone-row';
import { AccountHolderCard } from './account-holder-card';
import { TrialEndingBanner } from '@/components/subscription/trial-ending-banner';
import {
  CareProfilesCard,
  CoveredByAccountHolderCard,
  PlanUsageCard,
  RecordsCard,
  SubscriptionCard,
} from './settings-cards';
import { DeleteAccountSection } from './delete-account-section';
import { PasswordForm } from './password-form';
import { formatDisplayDate } from '@/lib/date';
import type { AuthUser } from '@/types/auth';
import type { CareProfile } from '@/types/profiles';
import { useAccountRole } from '@/lib/use-account-role';

type SettingsNewLayoutProps = {
  user: AuthUser | null;
  profiles: CareProfile[];
};

function DynamicValue({ value }: { value: string | null | undefined }) {
  const normalizedValue = value?.trim();

  return <span>{normalizedValue || 'Not provided'}</span>;
}

/** The tinted square an icon sits in, on the notification preference rows. */
function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF6EE] text-[#108135]" aria-hidden>
      {children}
    </span>
  );
}

function DetailIcon({ src, alt }: { src: string; alt: string }) {
  return <img src={src} alt={alt} aria-hidden="true" className="mr-1 inline-block h-[14px] w-[14px] align-[-2px]" />;
}

type PreferenceIconName = 'theme' | 'date' | 'time' | 'temperature' | 'weight';

function PreferenceIcon({ name }: { name: PreferenceIconName }) {
  if (name === 'date') {
    return <img src="/images/dashboard/calendar_v2.svg" alt="" aria-hidden="true" className="h-6 w-6" />;
  }

  if (name === 'temperature') {
    return <img src="/images/dashboard/Temperature.svg" alt="" aria-hidden="true" className="h-7 w-7" />;
  }

  if (name === 'theme') {
    return <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path strokeLinecap="round" d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" /></svg>;
  }

  if (name === 'time') {
    return <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" d="M12 7v5l3 2" /></svg>;
  }

  return <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 3v11.2a4 4 0 1 0 6 0V3a3 3 0 0 0-6 0Z" /><path strokeLinecap="round" d="M12 17v3M16 7h2M16 10h2" /></svg>;
}

function ChevronIcon() {
  return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" /></svg>;
}

function Toggle({ enabled, onClick, label }: { enabled: boolean; onClick?: () => void; label?: string }) {
  return <button type="button" role={onClick ? 'switch' : undefined} aria-label={onClick ? label : undefined} aria-checked={onClick ? enabled : undefined} onClick={onClick} className={`relative inline-flex h-5 w-9 shrink-0 select-none items-center rounded-full border-0 p-0 transition-[background-color] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#108135]/35 ${enabled ? 'bg-[#108135]' : 'bg-[#DDE7E1]'}`} aria-hidden={onClick ? undefined : true}><span className={`absolute left-0.5 h-4 w-4 will-change-transform rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${enabled ? 'translate-x-4' : 'translate-x-0'}`} /></button>;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="border-b border-[#E7EEE9] bg-[#F4F6F5] px-5 py-3 text-base font-bold text-[#263A30]">{children}</div>;
}

function formatMonthYear(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
}

function formatLongDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function AccountInformationCard({ user }: { user: AuthUser | null }) {
  // A caregiver has no plan of their own. The row read "Plan: Solo" -- the dormant plan on
  // their own row, not the one they are actually using, which is the account holder's.
  const { isCaregiver } = useAccountRole();
  // Account Status read "Active" and Last Login read "Today, 8:45 AM" for everyone — both
  // hardcoded. The status now follows whether deletion has been requested, and the login
  // time comes from the account, which the API had but was not sending.
  const accountStatus = user?.deletionRequestedAt ? 'Deletion scheduled' : 'Active';

  // Every row here is about the account, not about whichever care profile is selected.
  // "Member Type" and "Preferred Language" used to be read off the care profile, which put
  // the care recipient's details under a heading about the reader's own account — the same
  // confusion the card above it had.
  const rows: Array<{ icon: RowIconName; label: string; value: string | null | undefined }> = [
    { icon: 'calendar', label: 'Member Since', value: formatMonthYear(user?.createdAt) },
    { icon: 'status', label: 'Account Status', value: accountStatus },
    // "Last Login" is the sign-in before this one. Showing the current session's start
    // time made the row read "a few seconds ago" for everybody, which is the state the
    // hardcoded value was in. A brand new account has no earlier sign-in to name.
    { icon: 'clock', label: 'Last Login', value: formatDateTime(user?.lastLoginAt) ?? (user ? 'This is your first sign-in' : null) },
    ...(isCaregiver
      ? []
      : [{
          icon: 'plan' as RowIconName,
          label: 'Plan',
          value: user?.plan ? user.plan.charAt(0).toUpperCase() + user.plan.slice(1) : null,
        }]),
  ];

  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><SectionTitle>Account Information</SectionTitle><div className="divide-y divide-[#E7EEE9]">{rows.map(({ icon, label, value }) => <div key={label} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"><span className="flex items-center gap-3 text-[#43584B]"><span className="text-[#108135]"><RowIcon name={icon} /></span>{label}</span><div className="min-w-0 text-right font-medium text-[#263A30]"><DynamicValue value={value} /></div></div>)}<TimezoneRow currentTimezone={user?.timezone} /></div></section>;
}

/**
 * Row icons for the settings lists.
 *
 * These rows carried single characters picked for roughly looking like something — playing
 * card suits, a chess pawn, a clock face glyph. They render in whatever the system font
 * offers, which on Windows is often a black-and-white card suit, and they match nothing else
 * in the app. Drawn here in the same stroked style as `SecurityIcon` below.
 */
type RowIconName =
  | 'calendar'
  | 'status'
  | 'clock'
  | 'plan'
  | 'pill'
  | 'refill'
  | 'appointment'
  | 'bill'
  | 'checkin';

function RowIcon({ name }: { name: RowIconName }) {
  const common = 'h-4 w-4';
  const props = { className: common, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;

  if (name === 'calendar' || name === 'appointment') {
    return <svg {...props}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M8 3v4M16 3v4M3.5 10h17" strokeLinecap="round" /></svg>;
  }
  if (name === 'status') {
    return <svg {...props}><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12 2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
  if (name === 'clock') {
    return <svg {...props}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 1.8" strokeLinecap="round" /></svg>;
  }
  if (name === 'plan') {
    return <svg {...props}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 14.5h4" strokeLinecap="round" /></svg>;
  }
  if (name === 'pill') {
    return <svg {...props}><rect x="3.2" y="8.5" width="17.6" height="7" rx="3.5" transform="rotate(-40 12 12)" /><path d="M9.2 14.8 14.8 9.2" strokeLinecap="round" /></svg>;
  }
  if (name === 'refill') {
    return <svg {...props}><path d="M20 12a8 8 0 1 1-2.5-5.8" strokeLinecap="round" /><path d="M20 4v4h-4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
  if (name === 'bill') {
    return <svg {...props}><path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17Z" strokeLinejoin="round" /><path d="M9.5 8.5h5M9.5 12h5" strokeLinecap="round" /></svg>;
  }
  return <svg {...props}><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5c0 4.7-3.8 8.5-8.5 8.5a8.4 8.4 0 0 1-4-1L3.5 20.5l1-4.5a8.4 8.4 0 0 1-1-4c0-4.7 3.8-8.5 8.5-8.5Z" strokeLinejoin="round" /></svg>;
}

type SecurityIconName = 'password' | 'mfa' | 'alerts' | 'sessions' | 'roles';

function SecurityIcon({ name }: { name: SecurityIconName }) {
  if (name === 'alerts') {
    return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>;
  }

  if (name === 'roles') {
    return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 5 18.5V20M10.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M16 5.13a3 3 0 0 1 0 5.74" /></svg>;
  }

  if (name === 'sessions') {
    return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path strokeLinecap="round" d="M8 20h8M12 16v4" /></svg>;
  }

  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5" /><path strokeLinecap="round" strokeLinejoin="round" d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2" /></svg>;
}

const defaultNotificationSettings = {
  notify_medication_reminders: true,
  notify_refill_alerts: true,
  notify_appointment_reminders: true,
  notify_bill_alerts: true,
  notify_checkin_reminder: true,
};

type NotificationSettingKey = keyof typeof defaultNotificationSettings;

function NotificationPreferencesCard({ user }: { user: AuthUser | null }) {
  const { data: preferences } = useGetUserPreferencesQuery();
  const [updatePreferences] = useUpdateUserPreferencesMutation();
  const settings = {
    ...(user?.preferences?.notificationSettings ?? {}),
    ...(preferences?.notificationSettings ?? {}),
  };
  const remoteSettings = useMemo(() => ({
    ...defaultNotificationSettings,
    ...Object.fromEntries(
      Object.keys(defaultNotificationSettings)
        .filter((key) => typeof settings[key] === 'boolean')
        .map((key) => [key, Boolean(settings[key])]),
    ),
  }), [preferences?.notificationSettings, user?.preferences?.notificationSettings]);
  const [notificationSettings, setNotificationSettings] = useState(remoteSettings);
  const notificationSettingsRef = useRef(remoteSettings);
  const hasLocalChangesRef = useRef(false);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    if (!hasLocalChangesRef.current) {
      notificationSettingsRef.current = remoteSettings;
      setNotificationSettings(remoteSettings);
    }
  }, [remoteSettings]);

  const rows = [
    ['pill', 'Medication reminders', 'Reminders when medications are due to be taken', 'notify_medication_reminders'],
    ['refill', 'Refill alerts', 'Alerts when a medication refill is coming up', 'notify_refill_alerts'],
    ['appointment', 'Appointment reminders', 'Reminders before upcoming appointments', 'notify_appointment_reminders'],
    ['bill', 'Bill alerts', 'Alerts for overdue or upcoming bills', 'notify_bill_alerts'],
    ['checkin', 'Evening check-in reminder', 'A reminder after 5pm to complete the daily check-in', 'notify_checkin_reminder'],
  ] as const;

  function toggle(key: NotificationSettingKey) {
    const nextSettings = { ...notificationSettingsRef.current, [key]: !notificationSettingsRef.current[key] };
    notificationSettingsRef.current = nextSettings;
    hasLocalChangesRef.current = true;
    setNotificationSettings(nextSettings);

    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(() => updatePreferences({ notificationSettings: nextSettings }).unwrap())
      .catch(() => undefined);
  }

  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><div className="border-b border-[#DDE7E1] px-5 py-5"><h2 className="text-base font-bold text-[#263A30]">Notification Preferences</h2></div><div className="divide-y divide-[#E7EEE9]">{rows.map(([icon, label, description, key]) => <div key={label} className="flex min-h-[69px] items-center justify-between gap-4 px-5 py-5"><div className="flex min-w-0 flex-1 items-center gap-3"><IconBox><RowIcon name={icon} /></IconBox><div className="min-w-0"><p className="text-sm font-semibold text-[#263A30]">{label}</p><p className="line-clamp-2 text-xs leading-4 text-[#789087] xl:truncate xl:whitespace-nowrap">{description}</p></div></div><Toggle label={label} enabled={notificationSettings[key as NotificationSettingKey]} onClick={() => toggle(key as NotificationSettingKey)} /></div>)}</div></section>;
}

function SecurityCard({ user }: { user: AuthUser | null }) {
  const [passwordOpen, setPasswordOpen] = useState(false);

  return (
    <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white">
      <SectionTitle>Security</SectionTitle>
      <div className="divide-y divide-[#E7EEE9]">
        <div className="flex min-h-[58px] flex-wrap items-center justify-between gap-4 px-5 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-3 text-[#43584B]">
            <span className="shrink-0 text-[#108135]">
              <SecurityIcon name="password" />
            </span>
            Password
          </span>
          <div className="flex shrink-0 items-center gap-4">
            <span className="font-medium text-[#263A30]">••••••••</span>
            <button
              type="button"
              aria-expanded={passwordOpen}
              onClick={() => setPasswordOpen((open) => !open)}
              className="rounded-lg border border-[#108135] px-3 py-1.5 text-xs font-semibold text-[#108135] transition hover:bg-[#F3F8F4]"
            >
              {passwordOpen ? 'Close' : 'Change Password'}
            </button>
          </div>
        </div>

        {/* The button used to do nothing at all: the working password form was on the old
            panel further down the page, which is now gone. */}
        {passwordOpen ? (
          <div className="bg-[#FBFDFC] px-5 py-5">
            <PasswordForm />
          </div>
        ) : null}

        <div className="flex min-h-[58px] flex-wrap items-center justify-between gap-4 px-5 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-3 text-[#43584B]">
            <span className="shrink-0 text-[#108135]">
              <SecurityIcon name="mfa" />
            </span>
            Two-Factor Authentication
          </span>
          <div className="flex shrink-0 items-center gap-4">
            <span
              className={
                user?.mfaEnabled
                  ? 'rounded-md bg-[#E8F3EB] px-2 py-1 text-xs font-semibold text-[#108135]'
                  : 'font-medium text-[#263A30]'
              }
            >
              {user?.mfaEnabled ? 'Enabled' : 'Disabled'}
            </span>
            <Link
              href={`${authRoutes.userMfa}?from=settings`}
              className="rounded-lg border border-[#108135] px-3 py-1.5 text-xs font-semibold text-[#108135] transition hover:bg-[#F3F8F4]"
            >
              {user?.mfaEnabled ? 'Manage' : 'Enable'}
            </Link>
          </div>
        </div>

        <div className="flex min-h-[58px] flex-wrap items-center justify-between gap-4 border-t border-[#EDF3EF] px-5 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-3 text-[#43584B]">
            <span className="shrink-0 text-[#108135]">
              <SecurityIcon name="roles" />
            </span>
            <span className="min-w-0">
              Roles &amp; Permissions
              <span className="block text-xs text-[#789087]">
                Decide what each role can see and change on this care profile.
              </span>
            </span>
          </span>
          <Link
            href={circleRoutes.roles}
            className="shrink-0 rounded-lg border border-[#108135] px-3 py-1.5 text-xs font-semibold text-[#108135] transition hover:bg-[#F3F8F4]"
          >
            Manage
          </Link>
        </div>

        {/* "Login Alerts" and "Active Sessions" rows used to sit here with hardcoded values
            and buttons that did nothing. Nothing on the server backs either one, so they
            are gone rather than claiming settings that do not exist. */}
      </div>
    </section>
  );
}

export function SettingsNewLayout({ user, profiles }: SettingsNewLayoutProps) {
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const profile = useMemo(
    () => profiles.find((candidate) => candidate.id === activeProfileId) ?? profiles[0],
    [activeProfileId, profiles],
  );
  const { data: currentUser } = useGetMeQuery();
  const activeUser = currentUser ?? user;
  const { isCaregiver } = useAccountRole();

  return (
    <section className="space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="mt-2 text-base text-[#789087]">Manage your account, preferences, and security.</p>
      </div>

      <TrialEndingBanner />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_418px]">
        <div className="space-y-6">
          <AccountHolderCard user={activeUser} />
          <AccountInformationCard user={activeUser} />
          <SecurityCard user={activeUser} />
          <CareProfilesCard user={activeUser} profiles={profiles} />
        </div>
        <div className="space-y-6">
          <NotificationPreferencesCard user={activeUser} />
          {/* Both of these describe a subscription. A caregiver does not have one: they are
              on the account holder's plan, cannot change it, and the server refuses every
              billing call they could make from here. */}
          {isCaregiver ? null : <PlanUsageCard />}
          <RecordsCard />
        </div>
      </div>

      {isCaregiver ? <CoveredByAccountHolderCard /> : <SubscriptionCard user={activeUser} />}

      {/*
        No "Danger zone" header. The section says what it does and asks before doing it, which
        is the part that matters; the warning banner only made the page look alarming.
      */}
      <DeleteAccountSection />
    </section>
  );
}
