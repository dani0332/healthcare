'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { checkinRoutes } from '@/lib/routes';

type CheckinReminderItem = {
  profileId: string;
  elderName: string;
};

function storageKey(profileId: string, ymd: string) {
  return `kincare-checkin-dismiss:${profileId}:${ymd}`;
}

export function CheckinReminder({ items, todayYmd }: { items: CheckinReminderItem[]; todayYmd: string }) {
  const [hour, setHour] = useState(() => new Date().getHours());
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const item of items) {
      next[item.profileId] = sessionStorage.getItem(storageKey(item.profileId, todayYmd)) === '1';
    }
    setDismissed(next);
  }, [items, todayYmd]);

  const visibleItems = useMemo(() => {
    if (hour < 17 || items.length === 0) return [];
    return items.filter((item) => !dismissed[item.profileId]);
  }, [dismissed, hour, items]);

  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-[#E8B86D]/45 bg-[#FDF0E8] p-4 shadow-sm">
      <p className="text-sm font-semibold text-[#8b4a24]">Evening check-in reminder</p>
      <p className="mt-1 text-sm text-[#5C6D5F]">Take a minute to log how everyone is doing today.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {visibleItems.map((item) => (
          <li key={item.profileId} className="flex items-center gap-2">
            <Link
              href={`${checkinRoutes.list}?profileId=${encodeURIComponent(item.profileId)}`}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
            >
              Check in · {item.elderName}
            </Link>
            <button
              type="button"
              className="text-sm font-medium text-[#8A9A8D] underline"
              onClick={() => {
                sessionStorage.setItem(storageKey(item.profileId, todayYmd), '1');
                setDismissed((current) => ({ ...current, [item.profileId]: true }));
              }}
            >
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
