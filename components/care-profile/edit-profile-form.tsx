"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { updateCareProfile } from "@/app/actions/profile";

const BLOOD_TYPES = [
  "",
  "Unknown",
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

function TagField({
  label,
  description,
  tags,
  onAdd,
  onRemove,
  placeholder,
  accentClass,
}: {
  label: string;
  description: string;
  tags: string[];
  onAdd: (value: string) => void;
  onRemove: (index: number) => void;
  placeholder: string;
  accentClass: string;
}) {
  const [draft, setDraft] = useState("");

  const commit = useCallback(() => {
    const value = draft.trim();
    if (!value) return;
    onAdd(value);
    setDraft("");
  }, [draft, onAdd]);

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-[#2d4a38]">{label}</label>
      <p className="mb-2 text-xs text-[#5c6d5f]">{description}</p>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
          className="min-w-0 flex-1 rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={commit}
          className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-white ${accentClass} hover:opacity-90`}
        >
          Add
        </button>
      </div>
      {tags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {tags.map((tag, index) => (
            <li key={`${tag}-${index}`}>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#7BAE8A]/35 bg-[#7BAE8A]/10 px-3 py-1 text-sm text-[#2d4a38]">
                {tag}
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  className="ml-0.5 rounded-full p-0.5 text-[#5c6d5f] hover:bg-[#7BAE8A]/20 hover:text-[#1a2e22]"
                  aria-label={`Remove ${tag}`}
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Props = {
  profileId: string;
  initialValues: {
    fullName: string;
    dateOfBirth: string;
    bloodType: string;
    medicalConditions: string[];
    allergies: string[];
    notes: string;
  };
};

export function EditProfileForm({ profileId, initialValues }: Props) {
  const [fullName, setFullName] = useState(initialValues.fullName);
  const [dateOfBirth, setDateOfBirth] = useState(initialValues.dateOfBirth);
  const [bloodType, setBloodType] = useState(initialValues.bloodType);
  const [medicalConditions, setMedicalConditions] = useState<string[]>(initialValues.medicalConditions);
  const [allergies, setAllergies] = useState<string[]>(initialValues.allergies);
  const [notes, setNotes] = useState(initialValues.notes);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const initialSnapshot = useMemo(() => JSON.stringify(initialValues), [initialValues]);
  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        fullName,
        dateOfBirth,
        bloodType,
        medicalConditions,
        allergies,
        notes,
      }),
    [fullName, dateOfBirth, bloodType, medicalConditions, allergies, notes],
  );
  const hasUnsavedChanges = initialSnapshot !== currentSnapshot;

  function addCondition(value: string) {
    setMedicalConditions((prev) => (prev.includes(value) ? prev : [...prev, value]));
  }

  function addAllergy(value: string) {
    setAllergies((prev) => (prev.includes(value) ? prev : [...prev, value]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateCareProfile({
        profileId,
        fullName,
        dateOfBirth,
        bloodType,
        medicalConditions,
        allergies,
        notes,
      });
      if (result?.error) {
        setError(result.error);
      }
    });
  }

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

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {error && (
        <div className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
          {error}
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="fullName">
          Full name
        </label>
        <input
          id="fullName"
          name="fullName"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
          placeholder="e.g. Jordan Lee"
          autoComplete="name"
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="dob">
            Date of birth
          </label>
          <input
            id="dob"
            name="dateOfBirth"
            type="date"
            required
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="blood">
            Blood type
          </label>
          <select
            id="blood"
            name="bloodType"
            value={bloodType}
            onChange={(e) => setBloodType(e.target.value)}
            className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
          >
            {BLOOD_TYPES.map((opt) =>
              opt === "" ? (
                <option key="empty" value="">
                  Select…
                </option>
              ) : (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <TagField
        label="Medical conditions"
        description="Type a condition and press Enter or Add to save it as a tag."
        tags={medicalConditions}
        onAdd={addCondition}
        onRemove={(index) => setMedicalConditions((prev) => prev.filter((_, i) => i !== index))}
        placeholder="e.g. Type 2 diabetes"
        accentClass="bg-[#7BAE8A]"
      />

      <TagField
        label="Allergies"
        description="Add each allergy as its own tag."
        tags={allergies}
        onAdd={addAllergy}
        onRemove={(index) => setAllergies((prev) => prev.filter((_, i) => i !== index))}
        placeholder="e.g. Penicillin"
        accentClass="bg-[#F2A97E]"
      />

      <div>
        <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="notes">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full resize-y rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
          placeholder="Anything else caregivers should know…"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#7BAE8A]/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#5c6d5f]">
            This information is stored securely and only visible according to your sharing settings.
          </p>
          {hasUnsavedChanges && !isPending ? (
            <p className="mt-1 text-xs font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              Saving…
            </span>
          ) : (
            "Update care profile"
          )}
        </button>
      </div>
    </form>
  );
}
