"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { updateCareProfile } from "@/app/actions/profile";

const BLOOD_TYPES = [
  { value: "", label: "Unknown" },
  { value: "A+", label: "A+" },
  { value: "A-", label: "A-" },
  { value: "B+", label: "B+" },
  { value: "B-", label: "B-" },
  { value: "AB+", label: "AB+" },
  { value: "AB-", label: "AB-" },
  { value: "O+", label: "O+" },
  { value: "O-", label: "O-" },
] as const;
const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "non-binary", label: "Non-binary" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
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
  const fieldId = `tag-field-${label.toLowerCase().replace(/\s+/g, "-")}`;

  const commit = useCallback(() => {
    const value = draft.trim();
    if (!value) return;
    onAdd(value);
    setDraft("");
  }, [draft, onAdd]);

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={fieldId}>{label}</label>
      <p className="mb-2 text-xs text-[#5c6d5f]">{description}</p>
      <div className="flex gap-2">
        <input
          id={fieldId}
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
    isSelf: boolean;
    gender: string;
    dateOfBirth: string;
    bloodType: string;
    zipCode?: string;
    careSituation?: "independent" | "family" | "professional" | "facility" | "";
    medicalConditions: string[];
    allergies: string[];
    notes: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelationship?: string;
    primaryCareDoctor?: string;
    primaryCareDoctorPhone?: string;
    insuranceProvider?: string;
    insurancePolicyNumber?: string;
    pinnedNotes?: string;
  };
};

export function EditProfileForm({ profileId, initialValues }: Props) {
  const [fullName, setFullName] = useState(initialValues.fullName);
  const [gender, setGender] = useState(initialValues.gender);
  const [dateOfBirth, setDateOfBirth] = useState(initialValues.dateOfBirth);
  const [bloodType, setBloodType] = useState(initialValues.bloodType);
  const [zipCode, setZipCode] = useState(initialValues.zipCode ?? "");
  const [careSituation, setCareSituation] = useState<
    "independent" | "family" | "professional" | "facility" | ""
  >(initialValues.careSituation ?? "");
  const [zipError, setZipError] = useState<string | null>(null);
  const [medicalConditions, setMedicalConditions] = useState<string[]>(initialValues.medicalConditions);
  const [allergies, setAllergies] = useState<string[]>(initialValues.allergies);
  const [notes, setNotes] = useState(initialValues.notes);
  const [emergencyContactName, setEmergencyContactName] = useState(initialValues.emergencyContactName ?? "");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(initialValues.emergencyContactPhone ?? "");
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState(initialValues.emergencyContactRelationship ?? "");
  const [primaryCareDoctor, setPrimaryCareDoctor] = useState(initialValues.primaryCareDoctor ?? "");
  const [primaryCareDoctorPhone, setPrimaryCareDoctorPhone] = useState(initialValues.primaryCareDoctorPhone ?? "");
  const [insuranceProvider, setInsuranceProvider] = useState(initialValues.insuranceProvider ?? "");
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState(initialValues.insurancePolicyNumber ?? "");
  const [pinnedNotes, setPinnedNotes] = useState(initialValues.pinnedNotes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const initialSnapshot = useMemo(() => JSON.stringify(initialValues), [initialValues]);
  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        fullName,
        gender,
        dateOfBirth,
        bloodType,
        zipCode,
        careSituation,
        medicalConditions,
        allergies,
        notes,
        emergencyContactName,
        emergencyContactPhone,
        emergencyContactRelationship,
        primaryCareDoctor,
        primaryCareDoctorPhone,
        insuranceProvider,
        insurancePolicyNumber,
        pinnedNotes,
      }),
    [fullName, gender, dateOfBirth, bloodType, zipCode, careSituation, medicalConditions, allergies, notes, emergencyContactName, emergencyContactPhone, emergencyContactRelationship, primaryCareDoctor, primaryCareDoctorPhone, insuranceProvider, insurancePolicyNumber, pinnedNotes],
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
    setZipError(null);
    const zip = zipCode.trim();
    if (zip && !/^\d{5}$/.test(zip)) {
      setZipError("Please enter a valid 5-digit ZIP code.");
      return;
    }
    startTransition(async () => {
      const result = await updateCareProfile({
        profileId,
        fullName,
        gender,
        dateOfBirth,
        bloodType,
        zipCode: zip || undefined,
        careSituation: careSituation || undefined,
        medicalConditions,
        allergies,
        notes,
        emergencyContactName,
        emergencyContactPhone,
        emergencyContactRelationship,
        primaryCareDoctor,
        primaryCareDoctorPhone,
        insuranceProvider,
        insurancePolicyNumber,
        pinnedNotes,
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

      <div className="border-t border-[#7BAE8A]/20 pt-6">
        <h3 className="font-display mb-4 text-lg text-[#1A2E22]">Health Information</h3>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="dob">
              {initialValues.isSelf ? "Your date of birth" : "Date of birth"}
            </label>
            <input
              id="dob"
              name="dateOfBirth"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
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
              {BLOOD_TYPES.map((opt) => (
                <option key={opt.label} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-2 mt-4 block text-sm font-medium text-[#2d4a38]">
            {initialValues.isSelf ? "Your biological sex" : "Biological sex"}
          </label>
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((option) => {
              const selected = gender === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setGender((prev) => (prev === option.value ? "" : option.value))}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    selected
                      ? "bg-[#7BAE8A] text-white"
                      : "border border-[#E8E0D8] bg-white text-[#5C6D5F]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="zipCode">
              ZIP code
            </label>
            <p className="mb-2 text-xs text-[#5C6D5F]">
              Used to find local resources and providers near you. Optional.
            </p>
            <input
              id="zipCode"
              name="zipCode"
              type="text"
              maxLength={5}
              inputMode="numeric"
              pattern="\d{5}"
              value={zipCode}
              onChange={(e) => {
                setZipCode(e.target.value);
                if (zipError) setZipError(null);
              }}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. 90210"
            />
            {zipError ? <p className="mt-1 text-xs text-[#A32D2D]">{zipError}</p> : null}
          </div>
        </div>

        {!initialValues.isSelf ? (
          <div className="mt-4">
            <p className="mb-1 block text-sm font-medium text-[#2d4a38]">
              How is {fullName.trim() || "your loved one"} currently being cared for?
            </p>
            <p className="mb-2 text-xs text-[#5C6D5F]">
              Helps us tailor features and suggestions for your situation.
            </p>
            <div className="space-y-2">
              {[
                {
                  value: "independent" as const,
                  label: "Manages daily health independently with some support",
                },
                {
                  value: "family" as const,
                  label: "Primarily cared for by a family member or friend",
                },
                {
                  value: "professional" as const,
                  label: "Has a professional caregiver or home health aide",
                },
                {
                  value: "facility" as const,
                  label: "Lives in an assisted living or care facility",
                },
              ].map((opt) => {
                const checked = careSituation === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
                      checked
                        ? "border-[#7BAE8A] bg-[#F3EEE8] text-[#1A2E22]"
                        : "border-[#E8E0D8] bg-white text-[#5C6D5F]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="careSituation"
                      value={opt.value}
                      checked={checked}
                      onChange={(e) =>
                        setCareSituation(
                          e.target.value as "independent" | "family" | "professional" | "facility",
                        )
                      }
                      className="mt-0.5 h-4 w-4 accent-[#7BAE8A]"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}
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

      {/* Emergency Contact */}
      <div className="border-t border-[#7BAE8A]/20 pt-6">
        <h3 className="font-display text-lg text-[#1A2E22] mb-4">Emergency Contact</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecName">Contact name</label>
            <input id="ecName" value={emergencyContactName} onChange={(e) => setEmergencyContactName(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. Jane Smith" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecPhone">Contact phone</label>
            <input id="ecPhone" type="tel" value={emergencyContactPhone} onChange={(e) => setEmergencyContactPhone(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. (555) 123-4567" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="ecRel">Relationship</label>
            <input id="ecRel" value={emergencyContactRelationship} onChange={(e) => setEmergencyContactRelationship(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. Daughter" />
          </div>
        </div>
      </div>

      {/* Primary Care & Insurance */}
      <div className="border-t border-[#7BAE8A]/20 pt-6">
        <h3 className="font-display text-lg text-[#1A2E22] mb-4">Medical &amp; Insurance</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="pcd">Primary care doctor</label>
            <input id="pcd" value={primaryCareDoctor} onChange={(e) => setPrimaryCareDoctor(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. Dr. Sarah Chen" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="pcdPhone">Doctor phone</label>
            <input id="pcdPhone" type="tel" value={primaryCareDoctorPhone} onChange={(e) => setPrimaryCareDoctorPhone(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. (555) 987-6543" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="insProvider">Insurance provider</label>
            <input id="insProvider" value={insuranceProvider} onChange={(e) => setInsuranceProvider(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. Blue Cross Blue Shield" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="insPolicy">Policy number</label>
            <input id="insPolicy" value={insurancePolicyNumber} onChange={(e) => setInsurancePolicyNumber(e.target.value)}
              className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
              placeholder="e.g. XYZ123456789" />
          </div>
        </div>
      </div>

      {/* Pinned notes */}
      <div className="border-t border-[#7BAE8A]/20 pt-6">
        <h3 className="font-display text-lg text-[#1A2E22] mb-1">Pinned notes</h3>
        <p className="mb-3 text-xs text-[#5c6d5f]">Shown on the emergency QR card if enabled.</p>
        <textarea id="pinnedNotes" rows={3} value={pinnedNotes} onChange={(e) => setPinnedNotes(e.target.value)}
          className="w-full resize-y rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2"
          placeholder="e.g. DNR on file, prefers no opioids…" />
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
