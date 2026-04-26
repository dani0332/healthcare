"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Item = { profileId: string; elderName: string };

function storageKey(profileId: string, ymd: string) {
  return `kincare-checkin-dismiss:${profileId}:${ymd}`;
}

export function CheckinReminder({ items, todayYmd }: { items: Item[]; todayYmd: string }) {
  const [hour, setHour] = useState(() => new Date().getHours());
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const t = window.setInterval(() => setHour(new Date().getHours()), 60000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const it of items) {
      next[it.profileId] = sessionStorage.getItem(storageKey(it.profileId, todayYmd)) === "1";
    }
    setDismissed(next);
  }, [items, todayYmd]);

  const visible = useMemo(() => {
    if (hour < 17 || items.length === 0) return [];
    return items.filter((i) => !dismissed[i.profileId]);
  }, [hour, items, dismissed]);

  if (visible.length === 0) return null;

  return (
    <div className="mb-6 rounded-2xl border border-[#E8B86D]/45 bg-[#FDF0E8] p-4 shadow-sm print:hidden">
      <p className="text-sm font-semibold text-[#8b4a24]">Evening check-in reminder</p>
      <p className="mt-1 text-sm text-[#5C6D5F]">Take a minute to log how everyone is doing today.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {visible.map((i) => (
          <li key={i.profileId} className="flex items-center gap-2">
            <Link
              href={`/checkin?profileId=${encodeURIComponent(i.profileId)}`}
              className="inline-flex rounded-full bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
            >
              Check in · {i.elderName}
            </Link>
            <button
              type="button"
              className="text-sm font-medium text-[#8A9A8D] underline"
              onClick={() => {
                sessionStorage.setItem(storageKey(i.profileId, todayYmd), "1");
                setDismissed((d) => ({ ...d, [i.profileId]: true }));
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
