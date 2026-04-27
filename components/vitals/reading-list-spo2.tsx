"use client";

import { deleteVital } from "@/app/actions/vitals";
import { useTransition } from "react";

type Spo2Row = {
  id: string;
  measured_at: string;
  oxygen_saturation: number | null;
  notes: string | null;
  logged_by: string | null;
  logged_by_name: string | null;
};

type ReadingListSpo2Props = {
  rows: Spo2Row[];
  profileId: string;
  currentUserId: string;
};

type Spo2Bucket = "normal" | "concerning" | "critical" | "unknown";

const SPO2_COLORS: Record<Spo2Bucket, { bg: string; text: string }> = {
  normal:      { bg: "#EBF4EE", text: "#2D6A4F" },
  concerning:  { bg: "#FEF9C3", text: "#854D0E" },
  critical:    { bg: "#FEE2E2", text: "#991B1B" },
  unknown:     { bg: "#F3EEE8", text: "#5C6D5F" },
};

const SPO2_LABELS: Record<Spo2Bucket, string> = {
  normal:     "Normal",
  concerning: "Concerning",
  critical:   "Critical",
  unknown:    "—",
};

function classifySpo2(value: number | null): Spo2Bucket {
  if (value === null) return "unknown";
  if (value >= 95) return "normal";
  if (value >= 90) return "concerning";
  return "critical";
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

export function ReadingListSpo2({ rows, profileId, currentUserId }: ReadingListSpo2Props) {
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
            row.oxygen_saturation == null
              ? "—"
              : `${row.oxygen_saturation}%`;
          const bucket = classifySpo2(row.oxygen_saturation);
          const colors = SPO2_COLORS[bucket];
          const label = SPO2_LABELS[bucket];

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
