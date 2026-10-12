'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetMeQuery, useGetUserPreferencesQuery, useUpdateUserPreferencesMutation } from '@/store/api/usersApi';
import { useCancelSubscriptionMutation, useGetCurrentSubscriptionQuery } from '@/store/api/subscriptionApi';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import { profileRoutes } from '@/lib/routes';
import { formatDisplayDate } from '@/lib/date';
import type { AuthUser } from '@/types/auth';
import type { CareProfile } from '@/types/profiles';

type SettingsNewLayoutProps = {
  user: AuthUser | null;
  profiles: CareProfile[];
};

type ValueProps = {
  value: string | null | undefined;
  fallback: string;
  className?: string;
};

function StaticMarker() {
  return <strong className="font-bold text-[#108135]">Static</strong>;
}

function Value({ value, fallback, className = '' }: ValueProps) {
  const hasValue = Boolean(value?.trim());

  return (
    <span className={className}>
      {hasValue ? value : fallback}{' '}
      {!hasValue ? <StaticMarker /> : null}
    </span>
  );
}

function DynamicValue({ value }: { value: string | null | undefined }) {
  const normalizedValue = value?.trim();

  return <span>{normalizedValue || 'Not provided'}</span>;
}

function IconBox({ symbol }: { symbol: string }) {
  return <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF6EE] text-sm font-semibold text-[#108135]" aria-hidden>{symbol}</span>;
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

function relationshipLabel(profile: CareProfile | undefined) {
  if (!profile) return null;
  if (profile.isSelf) return 'Primary Patient';
  return profile.relationship.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ProfileInformationCard({ user, profile }: { user: AuthUser | null; profile: CareProfile | undefined }) {
  const displayName = profile?.fullName || user?.fullName;
  const photoUrl = profile?.photoUrl;
  const initials = (displayName || 'Profile').split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  const relationship = relationshipLabel(profile);

  return (
    <section className="rounded-xl border border-[#DDE7E1] bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
        <div><h2 className="text-base font-bold text-[#263A30]">Profile Information</h2><p className="mt-1 text-xs text-[#789087]">Manage your account, preferences, and security.</p></div>
        {profile ? <Link href={profileRoutes.edit(profile.id)} className="inline-flex items-center rounded-lg border border-[#DDE7E1] px-3 py-2 text-xs font-semibold text-[#108135] hover:bg-[#F3F8F4]">♙ Edit Profile</Link> : null}
      </div>
      <div className="flex flex-wrap items-center gap-5 px-5 pb-6">
        {photoUrl ? <img src={photoUrl} alt={displayName || 'Profile'} className="h-20 w-20 rounded-full object-cover" /> : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#E8F3EB] text-xl font-semibold text-[#108135]"><span>{initials}</span><span className="sr-only">Static photo placeholder</span></div>}
        <div className="min-w-0 space-y-1.5 text-sm leading-5 text-[#43584B]">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold text-[#263A30]"><DynamicValue value={displayName} /></h3><span className="rounded-md bg-[#E8F3EB] px-2 py-1 text-[11px] font-semibold text-[#108135]"><DynamicValue value={relationship} /></span></div>
          <p><DetailIcon src="/images/dashboard/email_v2.svg" alt="Email" /><DynamicValue value={user?.email} /></p>
          <p><DetailIcon src="/images/dashboard/calendar_v2.svg" alt="Date of birth" /><DynamicValue value={formatLongDate(profile?.dateOfBirth)} /></p>
        </div>
      </div>
    </section>
  );
}

function AccountInformationCard({ user, profile }: { user: AuthUser | null; profile: CareProfile | undefined }) {
  const timezone = user?.timezone;
  const rows: Array<{ icon: string; label: string; value: string | null | undefined; fallback?: string; dynamic?: boolean }> = [
    { icon: '♙', label: 'Member Type', value: relationshipLabel(profile), dynamic: true },
    { icon: '▣', label: 'Member Since', value: formatMonthYear(profile?.createdAt), dynamic: true },
    { icon: '♢', label: 'Account Status', value: null, fallback: 'Active' },
    { icon: '◷', label: 'Last Login', value: null, fallback: 'Today, 8:45 AM' },
    { icon: '◎', label: 'Preferred Language', value: profile?.preferredLanguage, dynamic: true },
    { icon: '◎', label: 'Time Zone', value: timezone, fallback: 'Not provided', dynamic: false },
  ];

  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><SectionTitle>Account Information</SectionTitle><div className="divide-y divide-[#E7EEE9]">{rows.map(({ icon, label, value, fallback, dynamic }) => <div key={label} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"><span className="flex items-center gap-3 text-[#43584B]"><span className="text-[#108135]">{icon}</span>{label}</span><div className="min-w-0 text-right font-medium text-[#263A30]">{dynamic ? <DynamicValue value={value} /> : <Value value={value} fallback={fallback ?? 'Not provided'} />}</div></div>)}</div></section>;
}

type SecurityIconName = 'password' | 'mfa' | 'alerts' | 'sessions';

function SecurityIcon({ name }: { name: SecurityIconName }) {
  if (name === 'alerts') {
    return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>;
  }

  if (name === 'sessions') {
    return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path strokeLinecap="round" d="M8 20h8M12 16v4" /></svg>;
  }

  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5" /><path strokeLinecap="round" strokeLinejoin="round" d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2" /></svg>;
}

function SecurityRow({ icon, label, value, action, staticValue = false, badge = false }: { icon: SecurityIconName; label: string; value: React.ReactNode; action: string; staticValue?: boolean; badge?: boolean }) {
  return <div className="flex min-h-[58px] items-center justify-between gap-4 px-5 py-3 text-sm"><span className="flex min-w-0 items-center gap-3 text-[#43584B]"><span className="shrink-0 text-[#108135]"><SecurityIcon name={icon} /></span>{label}</span><div className="flex shrink-0 items-center gap-4"><span className={badge ? 'rounded-md bg-[#E8F3EB] px-2 py-1 text-xs font-semibold text-[#108135]' : 'font-medium text-[#263A30]'}>{value}{staticValue ? <> <StaticMarker /></> : null}</span><button type="button" className="rounded-lg border border-[#108135] px-3 py-1.5 text-xs font-semibold text-[#108135] transition hover:bg-[#F3F8F4]">{action}</button></div></div>;
}

function SecurityCard({ user }: { user: AuthUser | null }) {
  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><SectionTitle>Security</SectionTitle><div className="divide-y divide-[#E7EEE9]"><SecurityRow icon="password" label="Password" value="••••••••" action="Change Password" staticValue /><SecurityRow icon="mfa" label="Two-Factor Authentication" value={user?.mfaEnabled ? 'Enabled' : 'Disabled'} action="Manage" badge={user?.mfaEnabled} /><SecurityRow icon="alerts" label="Login Alerts" value="Enabled" action="Manage" staticValue badge /><SecurityRow icon="sessions" label="Active Sessions" value="2 Active Sessions" action="View" staticValue /></div></section>;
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
    ['⌕', 'Medication reminders', 'Reminders when medications are due to be taken', 'notify_medication_reminders'],
    ['▣', 'Refill alerts', 'Alerts when a medication refill is coming up', 'notify_refill_alerts'],
    ['♧', 'Appointment reminders', 'Reminders before upcoming appointments', 'notify_appointment_reminders'],
    ['♢', 'Bill alerts', 'Alerts for overdue or upcoming bills', 'notify_bill_alerts'],
    ['◎', 'Evening check-in reminder', 'A reminder after 5pm to complete the daily check-in', 'notify_checkin_reminder'],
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

  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><div className="border-b border-[#DDE7E1] px-5 py-5"><h2 className="text-base font-bold text-[#263A30]">Notification Preferences</h2></div><div className="divide-y divide-[#E7EEE9]">{rows.map(([icon, label, description, key]) => <div key={label} className="flex min-h-[69px] items-center justify-between gap-4 px-5 py-5"><div className="flex min-w-0 flex-1 items-center gap-3"><IconBox symbol={icon} /><div className="min-w-0"><p className="text-sm font-semibold text-[#263A30]">{label}</p><p className="line-clamp-2 text-xs leading-4 text-[#789087] xl:truncate xl:whitespace-nowrap">{description}</p></div></div><Toggle label={label} enabled={notificationSettings[key as NotificationSettingKey]} onClick={() => toggle(key as NotificationSettingKey)} /></div>)}</div></section>;
}

function PreferencesCard() {
  const rows = [
    ['theme', 'Theme', 'Light'],
    ['date', 'Date Format', 'MM/DD/YYYY'],
    ['time', 'Time Format', '12-hour (AM/PM)'],
    ['temperature', 'Temperature Unit', '°F (Fahrenheit)'],
    ['weight', 'Weight Unit', 'kg (Kilograms)'],
  ];

  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><div className="border-b border-[#DDE7E1] px-5 py-5"><h2 className="text-base font-bold text-[#263A30]">Preferences</h2></div><div className="divide-y divide-[#E7EEE9]">{rows.map(([icon, label, value]) => <div key={label} className="flex items-center justify-between gap-3 px-5 py-[17px] text-sm"><span className="flex items-center gap-3 text-[#43584B]"><span className="flex h-6 w-6 shrink-0 items-center justify-center text-[#108135]"><PreferenceIcon name={icon as PreferenceIconName} /></span>{label}</span><span className="flex items-center gap-3 text-right font-medium text-[#263A30]">{value} <StaticMarker /><ChevronIcon /></span></div>)}</div></section>;
}

function SubscriptionCard({ user }: { user: AuthUser | null }) {
  const { data: subscription } = useGetCurrentSubscriptionQuery();
  const [cancelSubscription, cancelState] = useCancelSubscriptionMutation();
  const planName = subscription?.plan_details?.name ?? (user?.plan ? user.plan.replace(/\b\w/g, (letter) => letter.toUpperCase()) : null);
  const isFreePlan = (subscription?.plan ?? user?.plan ?? 'essential') === 'essential';
  const hasScheduledCancellation = Boolean(subscription?.cancel_at_period_end);

  const handleCancelSubscription = async () => {
    if (!window.confirm('Cancel this subscription at the end of the current billing period?')) return;
    await cancelSubscription().unwrap();
  };

  return <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><div className="flex items-center gap-3 border-b border-[#DDE7E1] bg-[#F4F6F5] px-5 py-4"><IconBox symbol="⊞" /><h2 className="text-base font-bold text-[#263A30]">Manage Subscriptions</h2></div><div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><div><p className="text-sm font-semibold text-[#263A30]">Current Plan: <Value value={planName} fallback="Premium Plus" /></p><p className="mt-1 text-xs text-[#789087]">Manage your billing and subscription preferences.</p>{hasScheduledCancellation ? <p className="mt-2 text-xs font-medium text-[#B56A2B]">Cancellation scheduled at the end of the current billing period.</p> : null}{cancelState.error ? <p className="mt-2 text-xs font-medium text-[#A32D2D]">{getApiErrorMessage(cancelState.error, 'Could not cancel subscription.')}</p> : null}</div><div className="flex flex-wrap items-center gap-2"><Link href="/pricing" className="rounded-lg border border-[#108135] px-3 py-2 text-xs font-semibold text-[#108135] hover:bg-[#F3F8F4]">Manage Subscriptions</Link><button type="button" disabled={isFreePlan || cancelState.isLoading || hasScheduledCancellation} onClick={() => void handleCancelSubscription()} title={isFreePlan ? 'Cancellation is available for paid subscriptions.' : undefined} className="rounded-lg border border-[#D7B8B2] px-3 py-2 text-xs font-semibold text-[#A32D2D] hover:bg-[#FEF5F4] disabled:cursor-not-allowed disabled:opacity-60">{hasScheduledCancellation ? 'Cancellation Scheduled' : cancelState.isLoading ? 'Cancelling...' : 'Cancel Subscription'}</button></div></div></section>;
}

export function SettingsNewLayout({ user, profiles }: SettingsNewLayoutProps) {
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const profile = useMemo(
    () => profiles.find((candidate) => candidate.id === activeProfileId) ?? profiles[0],
    [activeProfileId, profiles],
  );
  const { data: currentUser } = useGetMeQuery();
  const activeUser = currentUser ?? user;

  return <section className="space-y-6">
    <div><h1 className="text-[34px] font-bold leading-tight tracking-[-0.03em] text-[#1F3328]">Settings</h1><p className="mt-2 text-base text-[#789087]">Manage your account, preferences, and security.</p></div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_418px]">
      <div className="space-y-6"><ProfileInformationCard user={activeUser} profile={profile} /><AccountInformationCard user={activeUser} profile={profile} /><SecurityCard user={activeUser} /></div>
      <div className="space-y-6"><NotificationPreferencesCard user={activeUser} /><PreferencesCard /></div>
    </div>
    <SubscriptionCard user={activeUser} />
  </section>;
}
