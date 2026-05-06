"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { getTodayDoseCount, getTodayDoses, recordDose, undoDose } from "@/app/actions/medication";

type Props = {
  medicationId: string;
  medicationName: string;
  frequency: string | null;
};

function getMaxDailyDoses(frequency: string | null): number {
  if (!frequency) return 1;
  const f = frequency.toLowerCase().trim();
  if (f === "once daily") return 1;
  if (f === "twice daily") return 2;
  if (f === "three times daily") return 3;
  if (f === "four times daily") return 4;
  if (f === "as needed" || f === "as needed (prn)") return 99;
  // Fallback for any legacy free-text values
  if (f.includes("once")) return 1;
  if (f.includes("twice") || f === "bid") return 2;
  if (f.includes("three") || f === "tid") return 3;
  if (f.includes("four") || f === "qid") return 4;
  if (f.includes("as needed") || f.includes("prn")) return 99;
  return 1;
}

function getScheduledTimes(frequency: string | null): string[] {
  if (!frequency) return [];
  const f = frequency.toLowerCase().trim();
  if (f === "once daily") return ["09:00"];
  if (f === "twice daily") return ["09:00", "21:00"];
  if (f === "three times daily") return ["08:00", "14:00", "20:00"];
  if (f === "four times daily") return ["08:00", "12:00", "16:00", "20:00"];
  return [];
}

function matchDosesToSlots(
  slots: string[],
  doses: { id: string; taken_at: string }[],
  todayDateStr: string,
): Array<{
  slotTime: string;
  dose: { id: string; taken_at: string } | null;
}> {
  const remaining = [...doses];
  return slots.map((slotTime) => {
    if (remaining.length === 0) return { slotTime, dose: null };
    const matched = remaining.shift()!;
    return { slotTime, dose: matched };
  });
}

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

export function DoseTracker({ medicationId, medicationName, frequency }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [timeValue, setTimeValue] = useState(() => toLocalISOString(new Date()));
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [todayDoses, setTodayDoses] = useState<{ id: string; taken_at: string }[]>([]);

  // Last recorded dose - for undo
  const [lastDose, setLastDose] = useState<{ id: string; takenAt: string } | null>(null);
  const [undoPending, startUndoTransition] = useTransition();
  const [undoError, setUndoError] = useState<string | null>(null);

  // Auto-dismiss undo banner after 10s
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const confirmModalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const previousConfirmFocusRef = useRef<HTMLElement | null>(null);
  const slots = getScheduledTimes(frequency);
  const todayDateStr = new Date().toISOString().slice(0, 10);
  useEffect(() => {
    if (lastDose) {
      undoTimer.current = setTimeout(() => setLastDose(null), 10000);
    }
    return () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, [lastDose]);

  useEffect(() => {
    getTodayDoses(medicationId).then(({ doses }) => {
      setTodayDoses(doses);
    });
  }, [medicationId, lastDose]);

  useEffect(() => {
    if (!showModal) {
      previousFocusRef.current?.focus();
      return;
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = modalRef.current;
    if (!modal) return;
    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowModal(false);
        return;
      }
      if (e.key !== "Tab") return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    modal.addEventListener("keydown", handleKeyDown);
    return () => modal.removeEventListener("keydown", handleKeyDown);
  }, [showModal]);

  useEffect(() => {
    if (!showConfirm) {
      previousConfirmFocusRef.current?.focus();
      return;
    }
    previousConfirmFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = confirmModalRef.current;
    if (!modal) return;
    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowConfirm(false);
        return;
      }
      if (e.key !== "Tab") return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    modal.addEventListener("keydown", handleKeyDown);
    return () => modal.removeEventListener("keydown", handleKeyDown);
  }, [showConfirm]);

  function openModal() {
    setTimeValue(toLocalISOString(new Date())); // refresh to now
    setError(null);
    setShowModal(true);
  }

  async function handleConfirm() {
    setError(null);
    const takenAt = new Date(timeValue).toISOString();
    const maxDoses = getMaxDailyDoses(frequency);

    // Check today's dose count first
    const { count } = await getTodayDoseCount(medicationId);

    if (count >= maxDoses) {
      setError(
        `Maximum doses for today reached (${maxDoses} per day based on frequency).`,
      );
      return;
    }

    if (count > 0) {
      // Already taken once today — show confirmation
      setShowModal(false);
      setShowConfirm(true);
      return;
    }

    // First dose of the day — record immediately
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

  function confirmAdditionalDose() {
    const takenAt = new Date(timeValue).toISOString();
    setShowConfirm(false);
    startTransition(async () => {
      const res = await recordDose(medicationId, takenAt);
      if (res.error) {
        setError(res.error);
        return;
      }
      setLastDose({ id: res.doseId!, takenAt });
      setUndoError(null);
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

  function handleDeleteDose(doseId: string) {
    setUndoError(null);
    startUndoTransition(async () => {
      const res = await undoDose(doseId, medicationId);
      if (res.error) {
        setUndoError(res.error);
        return;
      }
      // If the deleted dose was the lastDose, clear the undo banner
      if (lastDose?.id === doseId) {
        setLastDose(null);
      }
      // Refresh the list
      const { doses } = await getTodayDoses(medicationId);
      setTodayDoses(doses);
    });
  }

  return (
    <>
      {/* Main section card */}
      <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">
            Dose Tracking
          </p>
          {todayDoses.length > 0 ? (
            <span className="rounded-full border border-[#7BAE8A]/40 bg-[#EBF4EE] px-3 py-1 text-xs font-semibold text-[#2d5c3d]">
              {todayDoses.length} dose{todayDoses.length === 1 ? "" : "s"} today
            </span>
          ) : null}
        </div>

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

        {slots.length > 0 ? (
          <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] p-3">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">
              Today&apos;s Schedule
            </p>
            <ul className="space-y-2">
              {matchDosesToSlots(slots, todayDoses, todayDateStr).map(
                ({ slotTime, dose }, index) => {
                  const [hours, minutes] = slotTime.split(":").map(Number);
                  const slotDate = new Date();
                  slotDate.setHours(hours!, minutes!, 0, 0);
                  const label = slotDate.toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  const isPast = slotDate.getTime() < Date.now();

                  return (
                    <li
                      key={slotTime}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        {dose ? (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A] text-[10px] font-bold text-white">
                            ✓
                          </span>
                        ) : (
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              isPast
                                ? "border-[#c45c4a] bg-[#fdf4f2]"
                                : "border-[#E8E0D8] bg-white"
                            }`}
                          />
                        )}
                        <div>
                          <p className="text-sm font-medium text-[#1A2E22]">
                            {label}
                          </p>
                          {dose ? (
                            <p className="text-xs text-[#5C6D5F]">
                              Taken at{" "}
                              {new Date(dose.taken_at).toLocaleTimeString(undefined, {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </p>
                          ) : (
                            <p
                              className={`text-xs ${
                                isPast ? "text-[#c45c4a]" : "text-[#8A9A8D]"
                              }`}
                            >
                              {isPast ? "Missed" : "Pending"}
                            </p>
                          )}
                        </div>
                      </div>
                      {dose ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteDose(dose.id)}
                          disabled={undoPending}
                          className="rounded-full border border-[#c45c4a]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#9b4336] transition-all hover:bg-[#fdf4f2] disabled:opacity-50"
                          aria-label={`Delete dose recorded at ${new Date(dose.taken_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
                        >
                          Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={openModal}
                          disabled={isPending}
                          className="rounded-full border border-[#7BAE8A]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#45785A] transition-all hover:bg-[#EBF4EE] disabled:opacity-50"
                        >
                          Log
                        </button>
                      )}
                    </li>
                  );
                },
              )}
            </ul>
          </div>
        ) : (
          todayDoses.length > 0 ? (
            <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">
                Today&apos;s doses
              </p>
              <ul className="space-y-1.5">
                {todayDoses.map((dose, index) => (
                  <li key={dose.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm text-[#1A2E22]">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7BAE8A] text-[10px] font-bold text-white">
                        {index + 1}
                      </span>
                      <span className="font-medium">
                        {new Date(dose.taken_at).toLocaleTimeString(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDose(dose.id)}
                      disabled={undoPending}
                      className="rounded-full border border-[#c45c4a]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#9b4336] transition-all hover:bg-[#fdf4f2] disabled:opacity-50"
                      aria-label={`Delete dose recorded at ${new Date(dose.taken_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null
        )}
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
          <div ref={modalRef} className="relative w-full max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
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

      {showConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setShowConfirm(false)}
            aria-hidden
          />
          <div ref={confirmModalRef} className="relative w-full max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
            <h2
              id="confirm-modal-title"
              className="font-display text-xl text-[#1A2E22]"
            >
              Already taken today
            </h2>
            <p className="mt-2 text-sm text-[#5C6D5F]">
              A dose of {medicationName} was already recorded today. Are you
              sure you want to record another dose?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAdditionalDose}
                disabled={isPending}
                className="rounded-full bg-[#F2A97E] px-5 py-2 text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60"
              >
                {isPending ? "Saving…" : "Yes, record dose"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
