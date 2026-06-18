'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useGetUserPreferencesQuery, useUpdateUserPreferencesMutation } from '@/store/api/usersApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { authSlice, selectAuthUser } from '@/store/slices/authSlice';
import type { NotificationPreferenceKey, NotificationPreferences } from '@/types/user';

const defaultNotificationPreferences: NotificationPreferences = {
  notify_medication_reminders: true,
  notify_refill_alerts: true,
  notify_appointment_reminders: true,
  notify_bill_alerts: true,
  notify_checkin_reminder: true,
};

const notificationItems: Array<{ key: NotificationPreferenceKey; label: string; description: string }> = [
  {
    key: 'notify_medication_reminders',
    label: 'Medication reminders',
    description: 'Reminders when medications are due to be taken',
  },
  {
    key: 'notify_refill_alerts',
    label: 'Refill alerts',
    description: 'Alerts when a medication refill is coming up',
  },
  {
    key: 'notify_appointment_reminders',
    label: 'Appointment reminders',
    description: 'Reminders before upcoming appointments',
  },
  {
    key: 'notify_bill_alerts',
    label: 'Bill alerts',
    description: 'Alerts for overdue or upcoming bills',
  },
  {
    key: 'notify_checkin_reminder',
    label: 'Evening check-in reminder',
    description: 'A reminder after 5pm to complete the daily check-in',
  },
];

function normalizeNotificationPreferences(settings: Record<string, unknown> | null | undefined): NotificationPreferences {
  return notificationItems.reduce<NotificationPreferences>(
    (acc, item) => ({
      ...acc,
      [item.key]: typeof settings?.[item.key] === 'boolean' ? Boolean(settings[item.key]) : defaultNotificationPreferences[item.key],
    }),
    { ...defaultNotificationPreferences },
  );
}

export function NotificationsForm() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const { data: preferences, isLoading } = useGetUserPreferencesQuery();
  const [updatePreferences, updateMeta] = useUpdateUserPreferencesMutation();
  const [prefs, setPrefs] = useState<NotificationPreferences>(() =>
    normalizeNotificationPreferences(user?.preferences?.notificationSettings),
  );

  const remotePrefs = useMemo(
    () => normalizeNotificationPreferences(preferences?.notificationSettings ?? user?.preferences?.notificationSettings),
    [preferences?.notificationSettings, user?.preferences?.notificationSettings],
  );

  useEffect(() => {
    setPrefs(remotePrefs);
  }, [remotePrefs]);

  function toggle(key: NotificationPreferenceKey) {
    setPrefs((current) => ({ ...current, [key]: !current[key] }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      const updated = await updatePreferences({
        notificationSettings: prefs,
      }).unwrap();

      if (user) {
        dispatch(authSlice.actions.setSession({ ...user, preferences: updated }));
      }

      toast.success('Notification preferences saved.');
    } catch {
      toast.error('We could not save notification preferences right now.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {notificationItems.map((item) => (
          <div key={item.key} className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#1A2E22]">{item.label}</p>
              <p className="mt-0.5 text-xs text-[#8A9A8D]">{item.description}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={item.label}
              aria-checked={prefs[item.key]}
              onClick={() => toggle(item.key)}
              disabled={isLoading || updateMeta.isLoading}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#7BAE8A] focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${
                prefs[item.key] ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  prefs[item.key] ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      <button
        type="submit"
        disabled={isLoading || updateMeta.isLoading}
        className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-60"
      >
        {updateMeta.isLoading ? 'Saving...' : 'Save preferences'}
      </button>
    </form>
  );
}
