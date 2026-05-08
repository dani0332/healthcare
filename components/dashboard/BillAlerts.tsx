"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

type DismissRecord = {
  snoozedUntil: number;
};

type Props = {
  overdueCount: number;
  dueSoonCount: number;
};

const STORAGE_KEY = "kincare_bill_alert_dismissals";
const OVERDUE_SNOOZE_MS = 24 * 60 * 60 * 1000;
const DUE_SOON_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function loadDismissals(): Record<string, DismissRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, DismissRecord>;
  } catch {
    return {};
  }
}

function saveDismissals(records: Record<string, DismissRecord>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // localStorage unavailable — fail silently
  }
}

function isSnoozed(records: Record<string, DismissRecord>, id: string): boolean {
  const record = records[id];
  if (!record) return false;
  return Date.now() < record.snoozedUntil;
}

function snooze(
  records: Record<string, DismissRecord>,
  id: string,
  durationMs: number,
): Record<string, DismissRecord> {
  return {
    ...records,
    [id]: { snoozedUntil: Date.now() + durationMs },
  };
}

export function BillAlerts({ overdueCount, dueSoonCount }: Props) {
  const [dismissals, setDismissals] = useState<Record<string, DismissRecord>>({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDismissals(loadDismissals());
    setMounted(true);
  }, []);

  function dismiss(id: string, durationMs: number) {
    const updated = snooze(dismissals, id, durationMs);
    setDismissals(updated);
    saveDismissals(updated);
  }

  if (!mounted) return null;

  const alerts = [];

  if (overdueCount > 0 && !isSnoozed(dismissals, "bills-overdue")) {
    alerts.push({
      id: "bills-overdue",
      iconBg: "bg-[#FCEBEB]",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A32D2D" strokeWidth="1.9" aria-hidden>
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M3 10h18" />
          <path d="M8 3v3M16 3v3" strokeLinecap="round" />
        </svg>
      ),
      label: `${overdueCount} overdue bill${overdueCount === 1 ? "" : "s"}`,
      detail: "You have bills past their due date. Review and mark as paid to keep your tracker accurate.",
      href: "/bills",
      chipLabel: "Review bills",
      chipClass: "border-[#A32D2D]/30 text-[#A32D2D] hover:bg-[#FCEBEB]",
      snoozeDuration: OVERDUE_SNOOZE_MS,
    });
  }

  if (dueSoonCount > 0 && !isSnoozed(dismissals, "bills-due-soon")) {
    alerts.push({
      id: "bills-due-soon",
      iconBg: "bg-[#FDF3EC]",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B06A2A" strokeWidth="1.9" aria-hidden>
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M3 10h18" />
          <path d="M8 3v3M16 3v3" strokeLinecap="round" />
        </svg>
      ),
      label: `${dueSoonCount} bill${dueSoonCount === 1 ? "" : "s"} due within 7 days`,
      detail: "Some bills are coming up soon. Stay ahead of due dates to avoid late fees.",
      href: "/bills",
      chipLabel: "View bills",
      chipClass: "border-[#B06A2A]/30 text-[#B06A2A] hover:bg-[#FDF3EC]",
      snoozeDuration: DUE_SOON_SNOOZE_MS,
    });
  }

  if (alerts.length === 0) return null;

  return (
    <div className="mb-[14px] space-y-2">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className="flex items-start gap-4 rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm"
        >
          <span className={`mt-0.5 flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] ${alert.iconBg}`}>
            {alert.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#1A2E22]">{alert.label}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#5C6D5F]">{alert.detail}</p>
          </div>
          <Link
            href={alert.href}
            className={`shrink-0 rounded-full border bg-white px-3 py-1.5 text-xs font-semibold transition-colors ${alert.chipClass}`}
          >
            {alert.chipLabel}
          </Link>
          <button
            type="button"
            onClick={() => dismiss(alert.id, alert.snoozeDuration)}
            aria-label={`Dismiss ${alert.label}`}
            className="shrink-0 rounded-full p-1.5 text-[#B0BAB4] transition-colors hover:bg-[#F3EEE8] hover:text-[#5C6D5F]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
