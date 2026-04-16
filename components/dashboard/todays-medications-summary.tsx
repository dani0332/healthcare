"use client";

import { markAllDosesTakenForToday } from "@/app/actions/dose";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Props = {
  profileId: string;
  elderName: string;
  scheduledDate: string;
  takenCount: number;
  totalCount: number;
};

export function TodaysMedicationsSummary({ profileId, elderName, scheduledDate, takenCount, totalCount }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (totalCount === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E8E0D8] bg-[#FDF8F4] p-4 text-sm text-[#8A9A8D]">
        No active medications to track today.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#7BAE8A]/30 bg-[#EBF4EE]/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7BAE8A]">Today&apos;s medications</p>
          <p className="mt-1 text-sm font-medium text-[#1A2E22]">
            {takenCount} of {totalCount} taken · {elderName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || takenCount === totalCount}
            onClick={() => {
              startTransition(async () => {
                await markAllDosesTakenForToday(profileId, scheduledDate);
                router.refresh();
              });
            }}
            className="rounded-full bg-[#7BAE8A] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mark all taken
          </button>
          <Link
            href={`/medications/today?profileId=${encodeURIComponent(profileId)}`}
            className="rounded-full border border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] hover:bg-[#EBF4EE]"
          >
            Open checklist
          </Link>
        </div>
      </div>
    </div>
  );
}
