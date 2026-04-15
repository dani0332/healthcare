"use client";

import Link from "next/link";
import { useTransition } from "react";
import { deleteMedication, setMedicationActiveState } from "@/app/actions/medication";

type Props = {
  medicationId: string;
  profileId: string;
  isActive: boolean;
};

export function MedicationDetailActions({
  medicationId,
  profileId,
  isActive,
}: Props) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:max-w-[280px] lg:flex-col">
      <Link
        href={`/medications/${encodeURIComponent(medicationId)}/edit`}
        className="inline-flex items-center justify-center rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
      >
        Edit medication
      </Link>

      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            await setMedicationActiveState(medicationId, !isActive);
          })
        }
        className="inline-flex w-full items-center justify-center rounded-full border border-[#7BAE8A]/45 bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE] disabled:opacity-60"
      >
        {isActive ? "Mark as inactive" : "Mark as active"}
      </button>

      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          const ok = window.confirm("Delete this medication? This action cannot be undone.");
          if (!ok) return;
          startTransition(async () => {
            await deleteMedication(medicationId);
          });
        }}
        className="inline-flex w-full items-center justify-center rounded-full border border-[#c45c4a]/35 bg-white px-4 py-2 text-sm font-semibold text-[#9b4336] transition-all duration-200 hover:bg-[#fdf4f2] disabled:opacity-60"
      >
        Delete medication
      </button>

      <Link
        href={`/medications?profileId=${encodeURIComponent(profileId)}`}
        className="inline-flex items-center justify-center rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
      >
        Back to list
      </Link>
    </div>
  );
}
