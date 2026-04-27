"use client";

import { deleteVital } from "@/app/actions/vitals";
import { useTransition } from "react";

type TempRow = {
  id: string;
  measured_at: string;
  temperature_value: number | null;
  temperature_unit: string | null;
  notes: string | null;
  logged_by: string | null;
  logged_by_name: string | null;
};

type ReadingListTempProps = {
  rows: TempRow[];
  profileId: string;
  currentUserId: string;
};

type TempBucket = "hypothermia" | "normal" | "low_fever" | "fever" | "high_fever" | "unknown";

const TEMP_COLORS: Record<TempBucket, { bg: string; text: string }> = {
  hypothermia: { bg: "#EBF1FB", text: "#1A5FA0" },
  normal:      { bg: "#EBF4EE", text: "#2D6A4F" },
  low_fever:   { bg: "#FEF9C3", text: "#854D0E" },
  fever:       { bg: "#FEE2E2", text: "#991B1B" },
  high_fever:  { bg: "#FCA5A5", text: "#7F1D1D" },
  unknown:     { bg: "#F3EEE8", text: "#5C6D5F" },
};

const TEMP_LABELS: Record<TempBucket, string> = {
  hypothermia: "Hypothermia",
  normal:      "Normal",
  low_fever:   "Low-grade fever",
  fever:       "Fever",
  high_fever:  "High fever",
  unknown:     "—",
};

function classifyTemp(value: number | null, unit: string | null): TempBucket {
  if (value === null) return "unknown";
  // Normalize to Fahrenheit
  const f = unit?.toLowerCase() === "c" ? (value * 9) / 5 + 32 : value;
  if (f < 97.0) return "hypothermia";
  if (f <= 99.0) return "normal";
  if (f <= 100.3) return "low_fever";
  if (f <= 103.0) return "fever";
  return "high_fever";
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function ReadingListTemp({ rows, profileId, currentUserId }: ReadingListTempProps) {
  const [pending, startTransition] = useTransition();

  function who(loggedBy: string | null, loggedByName: string | null, currentUserId: string): string {
    if (!loggedBy) return "";
    if (loggedBy === currentUserId) return "You";
    return loggedByName ?? "Caregiver";
  }

  return (
    <section
      className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm"
      data-profile-id={profileId}
    >
      <h3 className="font-display text-lg text-[#1A2E22]">Recent readings</h3>
      <ul className="mt-4 divide-y divide-[#E8E0D8]">
        {rows.map((row) => {
          const value =
            row.temperature_value == null
              ? "—"
              : `${row.temperature_value} ${row.temperature_unit?.trim() || "°F"}`;
          const bucket = classifyTemp(row.temperature_value, row.temperature_unit);
          const colors = TEMP_COLORS[bucket];
          const label = TEMP_LABELS[bucket];

          return (
            <li key={row.id} className="py-4 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[#1A2E22]">{value}</p>
                  <p className="text-xs text-[#8A9A8D]">{formatWhen(row.measured_at)}</p>
                  {who(row.logged_by ?? null, row.logged_by_name, currentUserId) ? (
                    <p className="text-xs text-[#5C6D5F]">
                      {who(row.logged_by ?? null, row.logged_by_name, currentUserId)}
                    </p>
                  ) : null}
                  {row.notes?.trim() ? (
                    <p className="mt-1 text-sm text-[#5C6D5F]">{row.notes}</p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-2">
                  {bucket !== "unknown" ? (
                    <span
                      className="whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ backgroundColor: colors.bg, color: colors.text }}
                    >
                      {label}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => startTransition(async () => {
                      await deleteVital(row.id);
                    })}
                    className="text-xs text-[#A32D2D] hover:underline disabled:opacity-40"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
