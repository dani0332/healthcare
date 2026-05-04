"use client";

import { type FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { updateMedication } from "@/app/actions/medication";

type Props = {
  medicationId: string;
  initialValues: {
    name: string;
    dosage: string;
    frequency: string;
    prescribingDoctor: string;
    pharmacy: string;
    refillDate: string;
    refillsRemaining: number | null;
    uses: string;
    sideEffects: string;
    isActive: boolean;
  };
};

export function EditMedicationForm({ medicationId, initialValues }: Props) {
  const [name, setName] = useState(initialValues.name);
  const [dosage, setDosage] = useState(initialValues.dosage);
  const [frequency, setFrequency] = useState(initialValues.frequency);
  const [prescribingDoctor, setPrescribingDoctor] = useState(initialValues.prescribingDoctor);
  const [pharmacy, setPharmacy] = useState(initialValues.pharmacy);
  const [refillDate, setRefillDate] = useState(initialValues.refillDate);
  const [refillsRemaining, setRefillsRemaining] = useState(
    initialValues.refillsRemaining != null ? String(initialValues.refillsRemaining) : "",
  );
  const [uses, setUses] = useState(initialValues.uses);
  const [sideEffects, setSideEffects] = useState(initialValues.sideEffects);
  const [isActive, setIsActive] = useState(initialValues.isActive);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const initialSnapshot = useMemo(() => JSON.stringify(initialValues), [initialValues]);
  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        name,
        dosage,
        frequency,
        prescribingDoctor,
        pharmacy,
        refillDate,
        refillsRemaining,
        uses,
        sideEffects,
        isActive,
      }),
    [name, dosage, frequency, prescribingDoctor, pharmacy, refillDate, refillsRemaining, uses, sideEffects, isActive],
  );
  const hasUnsavedChanges = initialSnapshot !== currentSnapshot;

  useEffect(() => {
    if (!hasUnsavedChanges || isPending) return;

    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const clickCapture = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const sameOriginHref = href.startsWith("/") || href.startsWith(window.location.origin);
      if (!sameOriginHref) return;
      const confirmed = window.confirm("You have unsaved changes. Leave this page anyway?");
      if (!confirmed) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("click", clickCapture, true);

    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("click", clickCapture, true);
    };
  }, [hasUnsavedChanges, isPending]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateMedication({
        medicationId,
        name,
        dosage,
        frequency,
        prescribingDoctor,
        pharmacy,
        refillDate,
        refillsRemaining: refillsRemaining.trim() ? Number(refillsRemaining) : null,
        uses,
        sideEffects,
        isActive,
      });

      if (result?.error) {
        setError(result.error);
      }
    });
  }

  const labelClass = "mb-1 block text-sm font-medium text-[#2d4a38]";
  const inputClass =
    "w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2";

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
          {error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="med-name">Medication name</label>
        <input
          id="med-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          placeholder="e.g. Metformin"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="med-dosage">Dosage</label>
          <input id="med-dosage" value={dosage} onChange={(e) => setDosage(e.target.value)} className={inputClass} placeholder="e.g. 500mg" />
        </div>
        <div>
          <label className={labelClass} htmlFor="med-frequency">Frequency</label>
          <select
            id="med-frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className={inputClass}
          >
            <option value="">Select frequency…</option>
            <option value="Once daily">Once daily</option>
            <option value="Twice daily">Twice daily</option>
            <option value="Three times daily">Three times daily</option>
            <option value="Four times daily">Four times daily</option>
            <option value="Every 8 hours">Every 8 hours</option>
            <option value="Every 6 hours">Every 6 hours</option>
            <option value="As needed">As needed</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="med-doctor">Prescribing doctor</label>
          <input id="med-doctor" value={prescribingDoctor} onChange={(e) => setPrescribingDoctor(e.target.value)} className={inputClass} placeholder="e.g. Dr. Chen" />
        </div>
        <div>
          <label className={labelClass} htmlFor="med-pharmacy">Pharmacy</label>
          <input id="med-pharmacy" value={pharmacy} onChange={(e) => setPharmacy(e.target.value)} className={inputClass} placeholder="e.g. CVS Main St" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="med-refill">Refill date</label>
          <input id="med-refill" type="date" value={refillDate} onChange={(e) => setRefillDate(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="med-refills-remaining">Refills remaining</label>
          <input
            id="med-refills-remaining"
            type="number"
            min={0}
            max={99}
            step={1}
            value={refillsRemaining}
            onChange={(e) => setRefillsRemaining(e.target.value)}
            className={inputClass}
            placeholder="e.g. 3"
          />
          <p className="mt-1 text-xs text-[#5C6D5F]">How many refills are left on this prescription</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="med-active">Status</label>
          <select id="med-active" value={isActive ? "active" : "inactive"} onChange={(e) => setIsActive(e.target.value === "active")} className={inputClass}>
            <option value="active">Active</option>
            <option value="inactive">Discontinued</option>
          </select>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="med-uses">Uses</label>
        <textarea id="med-uses" rows={4} value={uses} onChange={(e) => setUses(e.target.value)} className={inputClass} placeholder="What this medication treats..." />
      </div>

      <div>
        <label className={labelClass} htmlFor="med-side-effects">Side effects</label>
        <textarea id="med-side-effects" rows={4} value={sideEffects} onChange={(e) => setSideEffects(e.target.value)} className={inputClass} placeholder="Common side effects or cautions..." />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#7BAE8A]/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-[#5c6d5f]">Changes are saved securely and reflected across KinCare.</p>
          {hasUnsavedChanges && !isPending ? (
            <p className="mt-1 text-sm font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Update medication"}
        </button>
      </div>
    </form>
  );
}
