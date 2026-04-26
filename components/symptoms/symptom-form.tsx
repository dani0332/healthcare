"use client";

import { logSymptom } from "@/app/actions/symptom";
import { uploadSymptomPhoto } from "@/app/actions/symptom-photos";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const SUGGESTIONS = [
  "Dizziness",
  "Shortness of breath",
  "Chest pain",
  "Confusion",
  "Fatigue",
  "Nausea",
  "Pain",
  "Swelling",
  "Falls",
  "Headache",
  "Vision changes",
  "Cough",
  "Fever",
  "Chills",
  "Constipation",
];

function severityHue(sev: number) {
  return 120 - (Math.min(10, Math.max(1, sev)) - 1) * (120 / 9);
}

type Props = {
  profileId: string;
  onDone?: () => void;
};

export function SymptomForm({ profileId, onDone }: Props) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [severity, setSeverity] = useState(5);
  const [duration, setDuration] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sevLabel = severity <= 3 ? "Mild" : severity <= 7 ? "Moderate" : "Severe";
  const hue = severityHue(severity);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, [photoPreviewUrl]);

  function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setPhotoUploadError(null);
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(null);
    if (!f) {
      setPhotoFile(null);
      return;
    }
    setPhotoFile(f);
    setPhotoPreviewUrl(URL.createObjectURL(f));
  }

  function removePhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(null);
    setPhotoFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setPhotoUploadError(null);
    const file = photoFile;
    startTransition(async () => {
      const res = await logSymptom({
        profileId,
        symptom: name,
        severity,
        duration,
        notes,
        occurredAt: new Date(occurredAt).toISOString(),
      });
      if (res.error) {
        setError(res.error);
        setSuccessMessage(null);
        return;
      }
      if (file && res.id) {
        const up = await uploadSymptomPhoto(file, profileId, res.id);
        if ("error" in up) {
          setPhotoUploadError(up.error);
        }
      }
      setName("");
      setDuration("");
      setNotes("");
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
      setPhotoPreviewUrl(null);
      setPhotoFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setError(null);
      setSuccessMessage("✓ Symptom entry recorded");
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
      successTimerRef.current = setTimeout(() => setSuccessMessage(null), 3000);
      onDone?.();
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
      <h3 className="font-display text-lg text-[#1A2E22]">Log a symptom</h3>
      {error ? <p role="alert" className="text-sm text-[#7a3d32]">{error}</p> : null}

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="sx-name">
          Symptom
        </label>
        <input
          id="sx-name"
          list="sx-suggestions"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2.5 text-sm text-[#1A2E22] placeholder:text-[#8A9A8D] outline-none focus:border-[#7BAE8A]"
          placeholder="What did you notice?"
          required
        />
        <datalist id="sx-suggestions">
          {SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-medium text-[#2d4a38]" htmlFor="sx-sev">
            Severity ({severity}/10)
          </label>
          <span className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">{sevLabel}</span>
        </div>
        <input
          id="sx-sev"
          type="range"
          min={1}
          max={10}
          value={severity}
          onChange={(e) => setSeverity(Number(e.target.value))}
          className="mt-2 w-full accent-[hsl(var(--hue),50%,45%)]"
          style={{ ["--hue" as string]: String(hue) } as React.CSSProperties}
        />
        <div
          className="mt-2 h-2 w-full rounded-full"
          style={{
            background: `linear-gradient(90deg, hsl(120,45%,42%) 0%, hsl(45,70%,48%) 50%, hsl(0,65%,48%) 100%)`,
          }}
        />
      </div>

      {severity >= 8 ? (
        <div className="rounded-xl border border-[#E8B86D]/50 bg-[#FDF0E8] px-4 py-3 text-sm text-[#7a3d32]">
          This seems serious. Consider contacting a doctor or calling <strong>911</strong> if this is an emergency.
        </div>
      ) : null}

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="sx-dur">
          Duration
        </label>
        <input
          id="sx-dur"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#8A9A8D] outline-none focus:border-[#7BAE8A]"
          placeholder='e.g. "Started this morning" or "2 days"'
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="sx-when">
          When it occurred
        </label>
        <input
          id="sx-when"
          type="datetime-local"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="sx-notes">
          Notes
        </label>
        <textarea id="sx-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]" />
      </div>

      <div>
        <p className="text-sm font-medium text-[#2d4a38]">Add a photo (optional)</p>
        <label
          className="relative mt-1 block cursor-pointer rounded-xl border border-dashed border-[#E8E0D8] bg-[#F3EEE8] p-4 text-center transition-colors hover:bg-[#EBF4EE]"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            capture="environment"
            className="sr-only"
            onChange={onPhotoChange}
          />
          <span className="text-xs text-[#5C6D5F]">📷 Tap to take a photo or upload an image</span>
          <span className="mt-1 block text-xs text-[#5C6D5F]/70">Max 10MB · JPG, PNG, WebP, HEIC</span>
        </label>
        {photoPreviewUrl && photoFile ? (
          <div className="mt-2">
            <img
              src={photoPreviewUrl}
              alt="Selected"
              className="mt-2 w-full max-h-48 rounded-lg object-cover"
            />
            <button
              type="button"
              onClick={removePhoto}
              className="mt-2 text-xs text-red-400 hover:text-red-600"
            >
              Remove photo
            </button>
          </div>
        ) : null}
      </div>

      {photoUploadError ? (
        <p role="alert" className="text-sm text-[#7a3d32]">{photoUploadError}</p>
      ) : null}

      {successMessage ? (
        <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#EBF4EE] px-3 py-2 text-sm text-[#4A7A5C]">
          {successMessage}
        </p>
      ) : null}

      <p className="text-xs text-[#8A9A8D]">For reference only. Consult your doctor for medical advice.</p>

      <button type="submit" disabled={pending} className="w-full rounded-2xl bg-[#7BAE8A] py-3 text-sm font-semibold text-white disabled:opacity-60">
        Save to journal
      </button>
    </form>
  );
}
