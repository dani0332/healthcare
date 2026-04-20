"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { recordDose, undoDose } from "@/app/actions/medication";

type Props = {
  medicationId: string;
  medicationName: string;
};

function toLocalISOString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes())
  );
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function DoseTracker({ medicationId, medicationName }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [timeValue, setTimeValue] = useState(() => toLocalISOString(new Date()));
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Last recorded dose - for undo
  const [lastDose, setLastDose] = useState<{ id: string; takenAt: string } | null>(null);
  const [undoPending, startUndoTransition] = useTransition();
  const [undoError, setUndoError] = useState<string | null>(null);

  // Auto-dismiss undo banner after 10s
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (lastDose) {
      undoTimer.current = setTimeout(() => setLastDose(null), 10000);
    }
    return () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, [lastDose]);

  function openModal() {
    setTimeValue(toLocalISOString(new Date())); // refresh to now
    setError(null);
    setShowModal(true);
  }

  function handleConfirm() {
    setError(null);
    const takenAt = new Date(timeValue).toISOString();
    startTransition(async () => {
      const res = await recordDose(medicationId, takenAt);
      if (res.error) {
        setError(res.error);
        return;
      }
      setLastDose({ id: res.doseId!, takenAt });
      setUndoError(null);
      setShowModal(false);
    });
  }

  function handleUndo() {
    if (!lastDose) return;
    setUndoError(null);
    startUndoTransition(async () => {
      const res = await undoDose(lastDose.id, medicationId);
      if (res.error) {
        setUndoError(res.error);
        return;
      }
      setLastDose(null);
    });
  }

  return (
    <>
      {/* Main section card */}
      <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Dose Tracking</p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openModal}
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#4A7A5C] disabled:opacity-60"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Mark as taken
          </button>
        </div>

        {error ? (
          <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
        ) : null}

        {/* Undo banner */}
        {lastDose ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#7BAE8A]/40 bg-[#EBF4EE] px-4 py-3">
            <p className="text-sm text-[#2d5c3d]">
              ✓ Dose recorded at <span className="font-semibold">{formatTime(lastDose.takenAt)}</span>
            </p>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoPending}
              className="rounded-full border border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition-all hover:bg-white/80 disabled:opacity-60"
            >
              {undoPending ? "Undoing..." : "Undo"}
            </button>
          </div>
        ) : null}

        {undoError ? (
          <p className="mt-2 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">
            {undoError}
          </p>
        ) : null}
      </section>

      {/* Time prompt modal */}
      {showModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dose-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setShowModal(false)} aria-hidden />

          {/* Panel */}
          <div className="relative w-full max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
            <h2 id="dose-modal-title" className="font-display text-xl text-[#1A2E22]">
              Record dose
            </h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">{medicationName} - confirm the time taken</p>

            <div className="mt-5">
              <label
                htmlFor="dose-time"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#5C6D5F]"
              >
                Time taken
              </label>
              <input
                id="dose-time"
                type="datetime-local"
                value={timeValue}
                onChange={(e) => setTimeValue(e.target.value)}
                className="w-full rounded-xl border border-[#7BAE8A]/40 bg-[#F3EEE8] px-4 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
              />
              <p className="mt-1.5 text-xs text-[#8A9A8D]">Defaults to right now - adjust if needed.</p>
            </div>

            {error ? (
              <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">
                {error}
              </p>
            ) : null}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isPending || !timeValue}
                className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-[#4A7A5C] disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
