"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createMedication } from "@/app/actions/medication";
import { MedicationNameInput } from "@/components/medications/medication-name-input";
import { fetchMedicationDetails } from "@/lib/fda";

type Props = {
  profileId: string;
};

export function MedicationForm({ profileId }: Props) {
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("");
  const [prescribingDoctor, setPrescribingDoctor] = useState("");
  const [pharmacy, setPharmacy] = useState("");
  const [refillDate, setRefillDate] = useState("");
  const [refillsRemaining, setRefillsRemaining] = useState("");
  const [uses, setUses] = useState("");
  const [sideEffects, setSideEffects] = useState("");
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  async function handleMedicationSelected(selectedName: string) {
    if (!selectedName.trim()) return;
    // Clear existing FDA-populated fields when switching medications
    setUses("");
    setSideEffects("");
    setIsFetchingDetails(true);
    try {
      const details = await fetchMedicationDetails(selectedName);
      if (details) {
        if (details.uses) setUses(details.uses);
        if (details.sideEffects) setSideEffects(details.sideEffects);
      }
    } finally {
      setIsFetchingDetails(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const medicationName = name.trim();
      const result = await createMedication({
        profileId,
        name,
        dosage,
        frequency,
        prescribingDoctor,
        pharmacy,
        refillDate,
        refillsRemaining: refillsRemaining.trim() ? Number(refillsRemaining) : null,
        uses,
        sideEffects,
      });
      if (result?.error) {
        setError(result.error);
        setSuccessMessage(null);
        return;
      }
      setError(null);
      setSuccessMessage(`✓ ${medicationName} added successfully`);
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
      successTimerRef.current = setTimeout(() => {
        setSuccessMessage(null);
        setName("");
        setDosage("");
        setFrequency("");
        setPrescribingDoctor("");
        setPharmacy("");
        setRefillDate("");
        setRefillsRemaining("");
        setUses("");
        setSideEffects("");
      }, 3000);
    });
  }

  const fieldClass =
    "w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2";

  const labelClass = "mb-1 block text-sm font-medium text-[#2d4a38]";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="med-name">
          Medication name <span className="text-[#b85a2c]">*</span>
        </label>
        <MedicationNameInput
          id="med-name"
          name={name}
          onChange={setName}
          onSelected={handleMedicationSelected}
          disabled={isPending}
          className={fieldClass}
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="med-dosage">
            Dosage
          </label>
          <input
            id="med-dosage"
            name="dosage"
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            className={fieldClass}
            placeholder="e.g. 10 mg"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="med-frequency">
            Frequency
          </label>
          <select
            id="med-frequency"
            name="frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className={fieldClass}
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

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="med-doctor">
            Prescribing doctor
          </label>
          <input
            id="med-doctor"
            name="prescribingDoctor"
            value={prescribingDoctor}
            onChange={(e) => setPrescribingDoctor(e.target.value)}
            className={fieldClass}
            placeholder="Dr. name"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="med-pharmacy">
            Pharmacy
          </label>
          <input
            id="med-pharmacy"
            name="pharmacy"
            value={pharmacy}
            onChange={(e) => setPharmacy(e.target.value)}
            className={fieldClass}
            placeholder="Pharmacy name"
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="med-refill">
          Refill date
        </label>
        <input
          id="med-refill"
          name="refillDate"
          type="date"
          value={refillDate}
          onChange={(e) => setRefillDate(e.target.value)}
          className={fieldClass}
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="med-refills-remaining">
          Refills remaining
        </label>
        <input
          id="med-refills-remaining"
          name="refillsRemaining"
          type="number"
          min={0}
          max={99}
          step={1}
          value={refillsRemaining}
          onChange={(e) => setRefillsRemaining(e.target.value)}
          className={fieldClass}
          placeholder="e.g. 3"
        />
        <p className="mt-1 text-xs text-[#5C6D5F]">How many refills are left on this prescription</p>
      </div>

      <div>
        <label className={labelClass} htmlFor="med-uses">
          Uses
          {isFetchingDetails ? (
            <span className="ml-2 text-sm font-normal text-[#7BAE8A]">
              Loading from FDA…
            </span>
          ) : null}
        </label>
        <textarea
          id="med-uses"
          name="uses"
          rows={3}
          value={uses}
          onChange={(e) => setUses(e.target.value)}
          className={`${fieldClass} resize-y`}
          placeholder="What this medication is for…"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="med-side-effects">
          Side effects
        </label>
        <textarea
          id="med-side-effects"
          name="sideEffects"
          rows={3}
          value={sideEffects}
          onChange={(e) => setSideEffects(e.target.value)}
          className={`${fieldClass} resize-y`}
          placeholder="Known or observed side effects…"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#7BAE8A]/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-[#5c6d5f]">
          Fields marked with <span className="text-[#b85a2c]">*</span> are required. You can edit
          or add a photo later from your records.
        </p>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
              Saving…
            </span>
          ) : (
            "Save medication"
          )}
        </button>
      </div>
      {successMessage ? (
        <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#EBF4EE] px-3 py-2 text-sm text-[#4A7A5C]">
          {successMessage}
        </p>
      ) : null}
    </form>
  );
}
