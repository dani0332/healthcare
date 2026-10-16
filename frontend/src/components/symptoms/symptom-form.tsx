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
  variant?: 'default' | 'new';
};

export function SymptomForm({ profileId, variant = 'default' }: SymptomFormProps) {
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
  const isNewLayout = variant === 'new';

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
  const occurredDate = occurredAt.slice(0, 10);
  const occurredTime = occurredAt.slice(11, 16);

  function updateOccurredPart(part: 'date' | 'time', value: string) {
    const nextDate = part === 'date' ? value : occurredDate;
    const nextTime = part === 'time' ? value : occurredTime;
    setOccurredAt(`${nextDate}T${nextTime}`);
  }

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
    <form onSubmit={handleSubmit} className={`space-y-5 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6 ${isNewLayout ? 'xl:p-5' : ''}`}>
      <div className="border-b border-[#E7EEE9] pb-4">
        <h3 className="text-base font-bold text-[#263A30]">Log a Symptom</h3>
        <p className="mt-1 text-xs text-[#789087]">Capture details about any symptom you’re experiencing.</p>
      </div>

      {error ? (
        <p className="rounded-xl border border-[#E4B4AD] bg-[#FDF4F2] px-3 py-3 text-sm text-[#7A3D32]">{error}</p>
      ) : null}

      <div ref={symptomMenuRef} className="relative">
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-name">
          Symptom {isNewLayout ? <span aria-hidden="true">*</span> : null}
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
          placeholder={isNewLayout ? 'Select or type a symptom' : 'What did you notice?'}
          className="mt-1 w-full rounded-lg border border-[#DCE8E0] bg-white px-3 py-2.5 pr-10 text-sm text-[#1A2E22] placeholder:text-[#789087] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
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
            className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-[#DCE8E0] bg-white p-2 shadow-[0_16px_36px_rgba(26,46,34,0.14)]"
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
                    selected ? 'bg-[#F1F8F3] text-[#1A2E22]' : 'text-[#5C6D5F] hover:bg-[#F7FBF8] hover:text-[#1A2E22]'
                  }`}
                >
                  <span>{item}</span>
                  {selected ? (
                    <svg className="h-4 w-4 shrink-0 text-[#108135]" viewBox="0 0 20 20" fill="none" aria-hidden>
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
          <span className="rounded-md bg-[#F1F8F3] px-2 py-1 text-xs font-semibold uppercase tracking-wide text-[#108135]">{severityLabel}</span>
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
        <div className="rounded-xl border border-[#E8B86D]/50 bg-[#FEF7E8] px-4 py-3 text-sm text-[#7A5A20]">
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
          className="mt-1 w-full rounded-lg border border-[#DCE8E0] px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#789087] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
        />
      </div>

      {isNewLayout ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-occurred-date">When it occurred <span aria-hidden="true">*</span></label>
            <input id="symptom-occurred-date" type="date" value={occurredDate} onChange={(event) => updateOccurredPart('date', event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCE8E0] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15" />
          </div>
          <div>
            <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-occurred-time">Time</label>
            <input id="symptom-occurred-time" type="time" value={occurredTime} onChange={(event) => updateOccurredPart('time', event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCE8E0] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15" />
          </div>
        </div>
      ) : (
        <div>
          <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-occurred-at">When it occurred</label>
          <input id="symptom-occurred-at" type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCE8E0] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15" />
        </div>
      )}

      <div>
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptom-notes">
          Notes
        </label>
        <textarea
          id="symptom-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-[#DCE8E0] px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
        />
      </div>

      <div>
        <p className="text-sm font-medium text-[#2d4a38]">Add a photo (optional)</p>
        <label className="relative mt-1 block cursor-pointer rounded-lg border border-dashed border-[#DCE8E0] bg-[#F1F8F3] p-4 text-center transition-colors hover:bg-[#EAF5ED]">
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
            <button type="button" onClick={removePhoto} className="mt-2 text-xs text-[#B45345] hover:underline">
              Remove photo
            </button>
          </div>
        ) : null}
      </div>

      {photoError ? (
        <p className="rounded-xl border border-[#E4B4AD] bg-[#FDF4F2] px-3 py-3 text-sm text-[#7A3D32]">{photoError}</p>
      ) : null}

      {successMessage ? (
        <p className="rounded-xl border border-[#B9D8C3] bg-[#F1F8F3] px-3 py-3 text-sm text-[#2D6A4F]">{successMessage}</p>
      ) : null}

      <p className="text-xs text-[#789087]">For reference only. Consult your doctor for medical advice.</p>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-[#108135] py-3 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? 'Saving...' : 'Save to journal'}
      </button>
    </form>
  );
}
