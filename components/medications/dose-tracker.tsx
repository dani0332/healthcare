"use client";

import { logDose } from "@/app/actions/dose";
import { scheduledTimeLabel } from "@/lib/health/medication-time";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

export type DoseTrackerMedication = {
  id: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
};

export type DoseTrackerDose = {
  medication_id: string;
  taken: boolean | null;
  skip_reason: string | null;
  taken_at: string | null;
  notes: string | null;
};

type Props = {
  profileId: string;
  scheduledDate: string;
  medications: DoseTrackerMedication[];
  initialDoses: DoseTrackerDose[];
  showConfetti?: boolean;
};

function formatTakenTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function DoseTracker({ profileId, scheduledDate, medications, initialDoses, showConfetti = true }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dosesByMed, setDosesByMed] = useState<Record<string, DoseTrackerDose>>(() => {
    const m: Record<string, DoseTrackerDose> = {};
    for (const d of initialDoses) {
      m[d.medication_id] = d;
    }
    return m;
  });
  const [skipFor, setSkipFor] = useState<string | null>(null);
  const [skipReason, setSkipReason] = useState("");
  const [confetti, setConfetti] = useState(false);
  const prevAllTaken = useRef(false);
  const confettiInit = useRef(false);

  useEffect(() => {
    setDosesByMed(() => {
      const m: Record<string, DoseTrackerDose> = {};
      for (const d of initialDoses) {
        m[d.medication_id] = d;
      }
      return m;
    });
  }, [initialDoses]);

  const activeMeds = useMemo(() => medications.filter(Boolean), [medications]);

  const allTaken = useMemo(() => {
    if (activeMeds.length === 0) return false;
    return activeMeds.every((m) => dosesByMed[m.id]?.taken === true);
  }, [activeMeds, dosesByMed]);

  useEffect(() => {
    if (!showConfetti || activeMeds.length === 0) return;
    if (!confettiInit.current) {
      confettiInit.current = true;
      prevAllTaken.current = allTaken;
      return;
    }
    if (allTaken && !prevAllTaken.current) {
      setConfetti(true);
      const t = window.setTimeout(() => setConfetti(false), 3200);
      prevAllTaken.current = allTaken;
      return () => window.clearTimeout(t);
    }
    prevAllTaken.current = allTaken;
  }, [allTaken, activeMeds.length, showConfetti]);

  const applyDose = useCallback(
    (medicationId: string, taken: boolean, skippedReason: string, notes: string) => {
      startTransition(async () => {
        const res = await logDose({
          medicationId,
          profileId,
          scheduledDate,
          taken,
          skippedReason,
          notes,
        });
        if (!res.error) {
          setDosesByMed((prev) => ({
            ...prev,
            [medicationId]: {
              medication_id: medicationId,
              taken,
              skip_reason: taken ? null : skippedReason || null,
              taken_at: taken ? new Date().toISOString() : null,
              notes: notes || null,
            },
          }));
          setSkipFor(null);
          setSkipReason("");
          router.refresh();
        }
      });
    },
    [profileId, router, scheduledDate],
  );

  if (activeMeds.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E8E0D8] bg-white p-8 text-center shadow-sm">
        <p className="text-[#5C6D5F]">No active medications for this profile. Add medications to start tracking doses.</p>
      </div>
    );
  }

  return (
    <div className="relative">
      {confetti ? (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-2xl" aria-hidden>
          {Array.from({ length: 28 }).map((_, i) => (
            <span
              key={i}
              className="absolute h-2 w-2 rounded-full opacity-90"
              style={{
                left: `${(i * 37) % 100}%`,
                top: "-8px",
                background: ["#7BAE8A", "#F2A97E", "#E8B86D", "#A89CC8", "#89B8D4"][i % 5],
                animation: `kincareConfettiFall ${1.8 + (i % 5) * 0.15}s ease-out forwards`,
                animationDelay: `${(i % 8) * 0.05}s`,
                transform: `translateX(${(i % 3) * 8 - 8}px) rotate(${i * 17}deg)`,
              }}
            />
          ))}
        </div>
      ) : null}

      <ul className="space-y-4">
        {activeMeds.map((med) => {
          const dose = dosesByMed[med.id];
          const taken = dose?.taken === true;
          const skipped = dose?.taken === false;
          const timeLabel = scheduledTimeLabel(med.frequency);
          const dosageLine = [med.dosage?.trim(), med.frequency?.trim()].filter(Boolean).join(" · ") || "—";

          return (
            <li
              key={med.id}
              className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-display text-lg font-medium tracking-[-0.02em] text-[#1A2E22]">{med.name}</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">{dosageLine}</p>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">
                    Scheduled · <span className="text-[#4A7A5C]">{timeLabel}</span>
                  </p>
                </div>

                <div className="flex w-full flex-col gap-3 sm:max-w-xs">
                  {taken ? (
                    <div className="flex items-center gap-2 rounded-xl border border-[#7BAE8A]/45 bg-[#EBF4EE] px-4 py-3 text-sm font-semibold text-[#2d5c3d]">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#7BAE8A] text-white" aria-hidden>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M5 12l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span>Taken{dose?.taken_at ? ` · ${formatTakenTime(dose.taken_at)}` : ""}</span>
                    </div>
                  ) : skipped ? (
                    <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-4 py-3 text-sm text-[#5C6D5F]">
                      <p className="font-medium text-[#1A2E22]">Skipped</p>
                      {dose?.skip_reason?.trim() ? (
                        <p className="mt-1 text-sm">{dose.skip_reason.trim()}</p>
                      ) : (
                        <p className="mt-1 text-sm text-[#8A9A8D]">No reason provided</p>
                      )}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => applyDose(med.id, true, "", "")}
                        className="mt-3 w-full rounded-full border border-[#7BAE8A] bg-white py-2 text-xs font-semibold text-[#45785A] hover:bg-[#EBF4EE] disabled:opacity-60"
                      >
                        Mark as taken anyway
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => applyDose(med.id, true, "", "")}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7BAE8A] py-3.5 text-base font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#6a9e7a] disabled:opacity-60"
                      >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                          <path d="M5 12l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Mark as taken
                      </button>
                      {skipFor === med.id ? (
                        <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                          <label className="text-xs font-medium text-[#5C6D5F]" htmlFor={`skip-${med.id}`}>
                            Optional reason
                          </label>
                          <textarea
                            id={`skip-${med.id}`}
                            value={skipReason}
                            onChange={(e) => setSkipReason(e.target.value)}
                            rows={2}
                            className="mt-1 w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
                            placeholder="e.g. Away from home, refused dose…"
                          />
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              className="flex-1 rounded-full border border-[#E8E0D8] bg-white py-2 text-sm font-semibold text-[#5C6D5F]"
                              onClick={() => {
                                setSkipFor(null);
                                setSkipReason("");
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              className="flex-1 rounded-full bg-[#8A9A8D] py-2 text-sm font-semibold text-white disabled:opacity-60"
                              onClick={() => applyDose(med.id, false, skipReason, "")}
                            >
                              Confirm skip
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setSkipFor(med.id)}
                          className="w-full rounded-full border-2 border-[#E8E0D8] bg-white py-2.5 text-sm font-semibold text-[#5C6D5F] transition-colors hover:border-[#c45c4a]/35 hover:text-[#7a3d32]"
                        >
                          Skip
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

    </div>
  );
}
