'use client';

import type { ChangeEvent, CSSProperties, FormEvent, KeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { useCreateSymptomMutation, useUploadSymptomPhotoMutation } from '@/store/api/symptomsApi';

const SUGGESTIONS = [
  'Dizziness',
  'Shortness of breath',
  'Chest pain',
  'Confusion',
  'Fatigue',
  'Nausea',
  'Pain',
  'Swelling',
  'Falls',
  'Headache',
  'Vision changes',
  'Cough',
  'Fever',
  'Chills',
  'Constipation',
] as const;

function buildInitialOccurredAt() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function severityHue(severity: number) {
  return 120 - (Math.min(10, Math.max(1, severity)) - 1) * (120 / 9);
}

type SymptomFormProps = {
  profileId: string;
};

export function SymptomForm({ profileId }: SymptomFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const symptomMenuRef = useRef<HTMLDivElement>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [createSymptom, createState] = useCreateSymptomMutation();
  const [uploadSymptomPhoto, uploadState] = useUploadSymptomPhotoMutation();
  const [symptom, setSymptom] = useState('');
  const [symptomMenuOpen, setSymptomMenuOpen] = useState(false);
  const [severity, setSeverity] = useState(5);
  const [duration, setDuration] = useState('');
  const [occurredAt, setOccurredAt] = useState(buildInitialOccurredAt);
  const [notes, setNotes] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!symptomMenuRef.current?.contains(event.target as Node)) {
        setSymptomMenuOpen(false);
      }
    }

    function handleKeydown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setSymptomMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeydown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeydown);

      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }

      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, [photoPreviewUrl]);

  const isSubmitting = createState.isLoading || uploadState.isLoading;
  const severityLabel = severity <= 3 ? 'Mild' : severity <= 7 ? 'Moderate' : 'Severe';
  const sliderHue = severityHue(severity);
  const normalizedSymptom = symptom.trim().toLowerCase();
  const hasExactSuggestion = SUGGESTIONS.some((item) => item.toLowerCase() === normalizedSymptom);
  const visibleSuggestions = hasExactSuggestion
    ? SUGGESTIONS
    : SUGGESTIONS.filter((item) => item.toLowerCase().includes(normalizedSymptom));
  const symptomOptions = visibleSuggestions.length > 0 ? visibleSuggestions : SUGGESTIONS;

  function selectSymptom(value: string) {
    setSymptom(value);
    setSymptomMenuOpen(false);
  }

  function handleSymptomKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSymptomMenuOpen(true);
    }
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0] ?? null;
    setPhotoError(null);

    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl(null);
    }

    setPhotoFile(nextFile);

    if (nextFile) {
      setPhotoPreviewUrl(URL.createObjectURL(nextFile));
    }
  }

  function removePhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }

    setPhotoPreviewUrl(null);
    setPhotoFile(null);
    setPhotoError(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPhotoError(null);
    setSuccessMessage(null);

    try {
      const created = await createSymptom({
        profileId,
        symptom,
        severity,
        duration,
        notes,
        occurredAt: new Date(occurredAt).toISOString(),
      }).unwrap();

      let uploadErrorMessage: string | null = null;
      if (photoFile) {
        try {
          await uploadSymptomPhoto({
            symptomId: created.id,
            profileId,
            file: photoFile,
          }).unwrap();
        } catch (uploadError) {
          uploadErrorMessage = getApiErrorMessage(uploadError, 'We could not upload the photo right now.');
        }
      }

      setSymptom('');
      setSeverity(5);
      setDuration('');
      setOccurredAt(buildInitialOccurredAt());
      setNotes('');
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
      setPhotoPreviewUrl(null);
      setPhotoFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setPhotoError(uploadErrorMessage);
      setSuccessMessage('Symptom entry recorded.');

      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }

      successTimerRef.current = setTimeout(() => setSuccessMessage(null), 3000);
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'Could not log symptom.'));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
      <h3 className="font-display text-lg text-[#1A2E22]">Log a symptom</h3>

      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
      ) : null}

      <div ref={symptomMenuRef} className="relative">
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-name">
          Symptom
        </label>
        <input
          id="symptom-name"
          value={symptom}
          onChange={(event) => {
            setSymptom(event.target.value);
            setSymptomMenuOpen(true);
          }}
          onFocus={() => setSymptomMenuOpen(true)}
          onKeyDown={handleSymptomKeyDown}
          required
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={symptomMenuOpen}
          aria-controls="symptom-suggestions"
          placeholder="What did you notice?"
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2.5 pr-10 text-sm text-[#1A2E22] placeholder:text-[#8A9A8D] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/15"
        />
        <button
          type="button"
          onClick={() => setSymptomMenuOpen((open) => !open)}
          className="absolute bottom-2.5 right-3 text-[#5C6D5F] transition hover:text-[#1A2E22]"
          aria-label="Show symptom suggestions"
        >
          <svg className={`h-4 w-4 transition-transform ${symptomMenuOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" aria-hidden>
            <path d="M5 7.5 10 12.5 15 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {symptomMenuOpen ? (
          <div
            id="symptom-suggestions"
            role="listbox"
            className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-[#E8E0D8] bg-white p-2 shadow-[0_18px_40px_rgba(26,46,34,0.16)]"
          >
            {symptomOptions.map((item) => {
              const selected = item.toLowerCase() === symptom.trim().toLowerCase();
              return (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => selectSymptom(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                    selected ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'text-[#5C6D5F] hover:bg-[#F7FBF8] hover:text-[#1A2E22]'
                  }`}
                >
                  <span>{item}</span>
                  {selected ? (
                    <svg className="h-4 w-4 shrink-0 text-[#3B6B4E]" viewBox="0 0 20 20" fill="none" aria-hidden>
                      <path d="m4.5 10.5 3.25 3.25L15.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-severity">
            Severity ({severity}/10)
          </label>
          <span className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">{severityLabel}</span>
        </div>
        <input
          id="symptom-severity"
          type="range"
          min={1}
          max={10}
          value={severity}
          onChange={(event) => setSeverity(Number(event.target.value))}
          className="mt-2 w-full accent-[hsl(var(--hue),50%,45%)]"
          style={{ ['--hue' as string]: String(sliderHue) } as CSSProperties}
        />
        <div
          className="mt-2 h-2 w-full rounded-full"
          style={{
            background: 'linear-gradient(90deg, hsl(120,45%,42%) 0%, hsl(45,70%,48%) 50%, hsl(0,65%,48%) 100%)',
          }}
        />
      </div>

      {severity >= 8 ? (
        <div className="rounded-xl border border-[#E8B86D]/50 bg-[#FDF0E8] px-4 py-3 text-sm text-[#7a3d32]">
          This seems serious. Consider contacting a doctor or calling <strong>911</strong> if this is an emergency.
        </div>
      ) : null}

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-duration">
          Duration
        </label>
        <input
          id="symptom-duration"
          value={duration}
          onChange={(event) => setDuration(event.target.value)}
          placeholder='e.g. "Started this morning" or "2 days"'
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#8A9A8D] outline-none focus:border-[#3B6B4E]"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-occurred-at">
          When it occurred
        </label>
        <input
          id="symptom-occurred-at"
          type="datetime-local"
          value={occurredAt}
          onChange={(event) => setOccurredAt(event.target.value)}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E]"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-notes">
          Notes
        </label>
        <textarea
          id="symptom-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E]"
        />
      </div>

      <div>
        <p className="text-sm font-medium text-[#2d4a38]">Add a photo (optional)</p>
        <label className="relative mt-1 block cursor-pointer rounded-xl border border-dashed border-[#E8E0D8] bg-[#F3EEE8] p-4 text-center transition-colors hover:bg-[#EBF4EE]">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            capture="environment"
            className="sr-only"
            onChange={handlePhotoChange}
          />
          <span className="text-xs text-[#5C6D5F]">Tap to take a photo or upload an image</span>
          <span className="mt-1 block text-xs text-[#5C6D5F]/70">Max 10MB · JPG, PNG, WebP, HEIC</span>
        </label>

        {photoPreviewUrl ? (
          <div className="mt-2">
            <img src={photoPreviewUrl} alt="Selected symptom attachment" className="max-h-48 w-full rounded-lg object-cover" />
            <button type="button" onClick={removePhoto} className="mt-2 text-xs text-[#c45c4a] hover:underline">
              Remove photo
            </button>
          </div>
        ) : null}
      </div>

      {photoError ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{photoError}</p>
      ) : null}

      {successMessage ? (
        <p className="rounded-xl border border-[#3B6B4E]/30 bg-[#EBF4EE] px-3 py-2 text-sm text-[#2d6a4f]">{successMessage}</p>
      ) : null}

      <p className="text-xs text-[#8A9A8D]">For reference only. Consult your doctor for medical advice.</p>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-2xl bg-[#3B6B4E] py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
      >
        {isSubmitting ? 'Saving...' : 'Save to journal'}
      </button>
    </form>
  );
}
