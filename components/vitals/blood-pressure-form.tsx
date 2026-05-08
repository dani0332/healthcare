"use client";

import { logVital } from "@/app/actions/vitals";
import { BP_COLORS, classifyBloodPressure } from "@/lib/health/vitals-classify";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

type Props = {
  profileId: string;
  onLogged?: () => void;
};

export function BloodPressureForm({ profileId, onLogged }: Props) {
  const router = useRouter();
  const [sys, setSys] = useState("120");
  const [dia, setDia] = useState("80");
  const [hr, setHr] = useState("");
  const [measuredAt, setMeasuredAt] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [notes, setNotes] = useState("");
  const [expectedRange, setExpectedRange] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const parsed = useMemo(() => {
    const s = Number(sys);
    const di = Number(dia);
    if (!Number.isFinite(s) || !Number.isFinite(di)) return null;
    return { s, di };
  }, [sys, dia]);

  const classification = useMemo(() => {
    if (!parsed) return null;
    return classifyBloodPressure(parsed.s, parsed.di);
  }, [parsed]);

  const bandColor = classification ? BP_COLORS[classification.bucket] : "#7BAE8A";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    if (!parsed) {
      setError("Enter valid numbers for systolic and diastolic.");
      return;
    }
    const iso = new Date(measuredAt).toISOString();
    if (Number.isNaN(new Date(measuredAt).getTime())) {
      setError("Please choose a valid date and time.");
      return;
    }
    startTransition(async () => {
      const res = await logVital({
        profileId,
        vitalType: "blood_pressure",
        measuredAt: iso,
        systolic: parsed.s,
        diastolic: parsed.di,
        heartRate: hr.trim() ? Number(hr) : null,
        notes: expectedRange ? `[expected]${notes ? " " + notes : ""}` : notes,
      });
      if (res.error) {
        setError(res.error);
        return;
      } else {
        setError(null);
        setSuccessMessage(`✓ Reading logged — ${parsed.s}/${parsed.di} recorded`);
        if (successTimerRef.current) clearTimeout(successTimerRef.current);
        successTimerRef.current = setTimeout(() => {
          setSuccessMessage(null);
          setSys("");
          setDia("");
          setHr("");
          setNotes("");
          setExpectedRange(false);
        }, 3000);
        onLogged?.();
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-6">
      <h3 className="font-display text-lg font-medium text-[#1A2E22]">Log blood pressure</h3>
      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-6">
        <div className="flex flex-col items-center">
          <label className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">Systolic</label>
          <input
            inputMode="numeric"
            value={sys}
            onChange={(e) => setSys(e.target.value)}
            className="mt-1 w-[120px] rounded-2xl border-2 border-[#E8E0D8] bg-[#FDF8F4] py-4 text-center font-display text-4xl font-medium text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
            aria-label="Systolic pressure"
          />
        </div>
        <span className="pb-4 font-display text-4xl font-light text-[#8A9A8D]">/</span>
        <div className="flex flex-col items-center">
          <label className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">Diastolic</label>
          <input
            inputMode="numeric"
            value={dia}
            onChange={(e) => setDia(e.target.value)}
            className="mt-1 w-[120px] rounded-2xl border-2 border-[#E8E0D8] bg-[#FDF8F4] py-4 text-center font-display text-4xl font-medium text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
            aria-label="Diastolic pressure"
          />
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bp-hr">
          Heart rate (optional)
        </label>
        <input
          id="bp-hr"
          inputMode="numeric"
          value={hr}
          onChange={(e) => setHr(e.target.value)}
          className="mt-1 w-full max-w-xs rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#8A9A8D] outline-none focus:border-[#7BAE8A]"
          placeholder="bpm"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bp-when">
          Date &amp; time
        </label>
        <input
          id="bp-when"
          type="datetime-local"
          value={measuredAt}
          onChange={(e) => setMeasuredAt(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bp-notes">
          Notes
        </label>
        <textarea
          id="bp-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={expectedRange}
          onChange={(e) => setExpectedRange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[#E8E0D8] accent-[#7BAE8A]"
        />
        <span className="text-sm leading-snug text-[#5C6D5F]">
          This reading is within my expected range
          <span className="mt-0.5 block text-xs text-[#8A9A8D]">
            Use this if your doctor has set a personal target that differs from standard guidelines.
          </span>
        </span>
      </label>

      {classification ? (
        <div
          className="rounded-2xl border px-4 py-4 text-sm shadow-inner"
          style={{ borderColor: bandColor, backgroundColor: `${bandColor}18` }}
        >
          <p className="font-display text-lg font-medium" style={{ color: bandColor }}>
            {classification.label}
          </p>
          <p className="mt-1 text-[#1A2E22]">
            Reading {parsed!.s}/{parsed!.di} mmHg — AHA-style reference category for adults.
          </p>
          {classification.bucket === "crisis" ? (
            <p className="mt-2 font-medium text-[#7B6BAA]">Seek medical attention immediately if you have symptoms or this reading is confirmed.</p>
          ) : null}
          <p className="mt-3 text-xs leading-relaxed text-[#5C6D5F]">
            For reference only. Consult your doctor for medical advice.
          </p>
        </div>
      ) : null}

      {successMessage ? (
        <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#EBF4EE] px-3 py-2 text-sm text-[#4A7A5C]">
          {successMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-2xl bg-[#7BAE8A] py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        Save reading
      </button>
    </form>
  );
}
