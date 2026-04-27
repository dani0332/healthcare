"use client";

import { deleteVital } from "@/app/actions/vitals";
import { useTransition } from "react";

type WeightRow = {
  id: string;
  measured_at: string;
  weight_value: number | null;
  weight_unit: string | null;
  notes: string | null;
  logged_by: string | null;
  logged_by_name: string | null;
};

type ReadingListWeightProps = {
  rows: WeightRow[];
  profileId: string;
  currentUserId: string;
};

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

export function ReadingListWeight({ rows, profileId, currentUserId }: ReadingListWeightProps) {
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
            row.weight_value == null
              ? "—"
              : `${row.weight_value} ${row.weight_unit?.trim() || "lbs"}`;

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
                  {/* BADGE PLACEHOLDER */}
                  <div />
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
