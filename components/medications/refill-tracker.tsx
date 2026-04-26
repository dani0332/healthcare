"use client";

import { type FormEvent, useState, useTransition } from "react";
import { markAsRefilled } from "@/app/actions/medication";
import { MedicationActionToast } from "@/components/medications/medication-action-toast";

type Props = {
  medicationId: string;
  refillDate: string | null;
  daysToRefill: number | null;
  refillsRemaining: number | null;
};

export function RefillTracker({ medicationId, refillDate, daysToRefill, refillsRemaining }: Props) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(refillDate ?? "");
  const [currentRefillsRemaining, setCurrentRefillsRemaining] = useState<number | null>(refillsRemaining);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [toastNonce, setToastNonce] = useState(0);
  const [isPending, startTransition] = useTransition();

  const statusText =
    daysToRefill == null
      ? "Refill date not set"
      : daysToRefill < 0
        ? `${Math.abs(daysToRefill)} day${Math.abs(daysToRefill) === 1 ? "" : "s"} overdue`
        : daysToRefill <= 7
          ? `Due in ${daysToRefill} day${daysToRefill === 1 ? "" : "s"}`
          : `${daysToRefill} days remaining`;

  const statusClass =
    daysToRefill == null
      ? "text-[#5C6D5F]"
      : daysToRefill < 0
        ? "text-[#9b4336]"
        : daysToRefill <= 7
          ? "text-[#8b4a24]"
          : "text-[#2d5c3d]";

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const res = await markAsRefilled(medicationId, date, currentRefillsRemaining);
      if (res.error) {
        setError(res.error);
        return;
      }
      setCurrentRefillsRemaining(res.refillsRemaining ?? null);
      setSuccess(
        res.refillsRemaining === 0
          ? "✓ Marked as refilled · No refills remaining — contact your prescriber for a new prescription"
          : `✓ Marked as refilled · ${res.refillsRemaining ?? "Unknown"} refills remaining`,
      );
      setToastNonce((value) => value + 1);
      setOpen(false);
    });
  }

  return (
    <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
      {toastNonce > 0 ? <MedicationActionToast key={toastNonce} action="refilled" /> : null}
      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Refill Status</h2>
      <p className={`mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl ${statusClass}`}>{statusText}</p>
      <p className="mt-1 text-sm text-[#5C6D5F]">Refill date: {refillDate || "Not set"}</p>
      <p className="mt-1 text-xs text-[#8A9A8D]">Last updated: {new Date().toLocaleDateString()}</p>

      {error ? (
        <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
      ) : null}
      {success ? (
        <p className="mt-3 rounded-lg border border-[#7BAE8A]/35 bg-[#EBF4EE] px-3 py-2 text-sm text-[#2d5c3d]">{success}</p>
      ) : null}

      {currentRefillsRemaining != null ? (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
          <p className="text-sm text-[#5C6D5F]">Refills remaining</p>
          {currentRefillsRemaining >= 2 ? (
            <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#3B6B4E]">
              {currentRefillsRemaining} refills left
            </span>
          ) : currentRefillsRemaining === 1 ? (
            <span className="rounded-full bg-[#FDF3EC] px-2 py-0.5 text-xs font-medium text-[#B06A2A]">
              ⚠ 1 left — contact prescriber soon
            </span>
          ) : (
            <span className="rounded-full bg-[#FCEBEB] px-2 py-0.5 text-xs font-medium text-[#A32D2D]">
              ✕ No refills remaining
            </span>
          )}
        </div>
      ) : null}

      {currentRefillsRemaining === 0 ? (
        <p className="mt-3 text-sm text-[#A32D2D]">
          Contact your prescriber for a new prescription before refilling.
        </p>
      ) : (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
          >
            Mark as refilled
          </button>
        </div>
      )}

      {open && currentRefillsRemaining !== 0 ? (
        <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#5C6D5F]" htmlFor="new-refill-date">
              New refill date
            </label>
            <input
              id="new-refill-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2 text-sm text-[#1a2e22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C] disabled:opacity-60"
          >
            {isPending ? "Saving..." : "Save"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
