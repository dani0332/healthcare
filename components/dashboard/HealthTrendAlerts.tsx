"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

type Alert = {
  id: string;
  icon: ReactNode;
  iconBg: string;
  label: string;
  detail: string;
  href: string;
  chipLabel: string;
  chipClass: string;
};

type Props = {
  bpTrend: number[];
  bsTrend: number[];
  adherencePercent: number | null;
};

export function HealthTrendAlerts({ bpTrend, bsTrend, adherencePercent }: Props) {
  const alerts: Alert[] = [];

  // BP trending high: last 3 readings all >= 130 systolic
  if (bpTrend.length >= 3 && bpTrend.slice(-3).every((v) => v >= 130)) {
    alerts.push({
      id: "bp-high",
      iconBg: "bg-[#FCEBEB]",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A32D2D" strokeWidth="1.9" aria-hidden>
          <path d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.65-7 10-7 10Z" />
        </svg>
      ),
      label: "Blood pressure trending high",
      detail:
        "Last 3 readings were all elevated (>=130 systolic). Consider logging a new reading or contacting your care team.",
      href: "/vitals",
      chipLabel: "Review vitals",
      chipClass: "border-[#A32D2D]/30 text-[#A32D2D] hover:bg-[#FCEBEB]",
    });
  }

  // Blood sugar trending high: last 3 readings all >= 126 mg/dL
  if (bsTrend.length >= 3 && bsTrend.slice(-3).every((v) => v >= 126)) {
    alerts.push({
      id: "bs-high",
      iconBg: "bg-[#FDF3EC]",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B06A2A" strokeWidth="1.9" aria-hidden>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v5l3 2" strokeLinecap="round" />
        </svg>
      ),
      label: "Blood sugar trending high",
      detail:
        "Last 3 readings were all elevated (>=126 mg/dL). Fasting readings in this range may warrant a check-in with your doctor.",
      href: "/vitals",
      chipLabel: "Review vitals",
      chipClass: "border-[#B06A2A]/30 text-[#B06A2A] hover:bg-[#FDF3EC]",
    });
  }

  // Adherence low: below 70%
  if (adherencePercent !== null && adherencePercent < 70) {
    alerts.push({
      id: "adherence-low",
      iconBg: "bg-[#EBF4EE]",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A7A5C" strokeWidth="1.9" aria-hidden>
          <rect x="3" y="8" width="18" height="8" rx="4" />
          <path d="M8 8l8 8" />
        </svg>
      ),
      label: "Medication adherence below 70%",
      detail: `${adherencePercent}% of doses taken in the last 7 days. Consistent adherence helps medications work as prescribed.`,
      href: "/medications",
      chipLabel: "View medications",
      chipClass: "border-[#4A7A5C]/30 text-[#4A7A5C] hover:bg-[#EBF4EE]",
    });
  }

  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const visible = alerts.filter((a) => !dismissed.has(a.id));
  if (visible.length === 0) return null;

  return (
    <div className="mb-[14px] space-y-2">
      {visible.map((alert) => (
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
            onClick={() => setDismissed((prev) => new Set(prev).add(alert.id))}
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
