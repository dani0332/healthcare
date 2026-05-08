"use client";

import { logVital } from "@/app/actions/vitals";
import { BS_COLORS, bloodSugarMgDl, classifyBloodSugarMgDl } from "@/lib/health/vitals-classify";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

const CONTEXTS: { value: string; label: string }[] = [
  { value: "fasting", label: "Fasting" },
  { value: "before_meal", label: "Before meal" },
  { value: "after_meal", label: "After meal (1 hour)" },
  { value: "2hrs_after_meal", label: "2 hours after meal" },
  { value: "bedtime", label: "Bedtime" },
  { value: "random", label: "Random" },
];

type Props = {
  profileId: string;
  onLogged?: () => void;
};

export function BloodSugarForm({ profileId, onLogged }: Props) {
  const router = useRouter();
  const [value, setValue] = useState("100");
  const [unit, setUnit] = useState<"mg/dL" | "mmol/L">("mg/dL");
  const [context, setContext] = useState<string>(CONTEXTS[0]!.value);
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

  const num = Number(value);
  const mgDl = useMemo(() => (Number.isFinite(num) ? bloodSugarMgDl(num, unit) : NaN), [num, unit]);
  const classification = useMemo(() => {
    if (!Number.isFinite(mgDl)) return null;
    return classifyBloodSugarMgDl(mgDl, context);
  }, [mgDl, context]);

  const bandColor = classification ? BS_COLORS[classification.bucket] : "#7BAE8A";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    if (!Number.isFinite(num)) {
      setError("Enter a valid glucose value.");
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
        vitalType: "blood_sugar",
        measuredAt: iso,
        bloodSugarValue: num,
        bloodSugarUnit: unit,
        bloodSugarContext: context,
        notes: expectedRange ? `[expected]${notes ? " " + notes : ""}` : notes,
      });
      if (res.error) {
        setError(res.error);
        return;
      } else {
        setError(null);
        setSuccessMessage(`✓ Reading logged — ${num} ${unit} recorded`);
        if (successTimerRef.current) clearTimeout(successTimerRef.current);
        successTimerRef.current = setTimeout(() => {
          setSuccessMessage(null);
          setValue("");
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
      <h3 className="font-display text-lg font-medium text-[#1A2E22]">Log blood sugar</h3>
      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]" role="alert">
          {error}
        </p>
      ) : null}

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bs-val">
          Glucose value
        </label>
        <input
          id="bs-val"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="mt-1 w-full max-w-xs rounded-2xl border-2 border-[#E8E0D8] bg-[#FDF8F4] py-3 text-center font-display text-3xl font-medium text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(["mg/dL", "mmol/L"] as const).map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              unit === u ? "bg-[#7BAE8A] text-white" : "border border-[#E8E0D8] bg-white text-[#5C6D5F]"
            }`}
          >
            {u}
          </button>
        ))}
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bs-ctx">
          Context
        </label>
        <select
          id="bs-ctx"
          value={context}
          onChange={(e) => setContext(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        >
          {CONTEXTS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bs-when">
          Date &amp; time
        </label>
        <input
          id="bs-when"
          type="datetime-local"
          value={measuredAt}
          onChange={(e) => setMeasuredAt(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bs-notes">
          Notes
        </label>
        <textarea
          id="bs-notes"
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
            About {Math.round(mgDl)} mg/dL equivalent — ADA-oriented reference for screening education (not a diagnosis).
          </p>
          {classification.bucket === "low" ? (
            <p className="mt-2 font-medium text-[#356783]">Monitor closely and follow your care plan for lows.</p>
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
