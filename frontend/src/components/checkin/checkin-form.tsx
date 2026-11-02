'use client';

import type { FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { FEELING_OPTIONS, getCheckinErrorMessage } from '@/lib/checkins';
import { useUpsertCheckinMutation } from '@/store/api/checkinsApi';
import type { Checkin, CheckinAppetite, CheckinMood, CheckinQuality } from '@/types/checkins';

const MED_TOGGLES = ['Yes', 'No'] as const;
const LEVELS = ['Poor', 'Fair', 'Good', 'Excellent'] as const;
type MoodValue = Exclude<CheckinMood, 'content'>;

const MOODS: { label: string; value: MoodValue }[] = [
  { label: 'Sad', value: 'sad' },
  { label: 'Anxious', value: 'anxious' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Calm', value: 'calm' },
  { label: 'Happy', value: 'happy' },
];

const MOOD_FEELING_SCORES: Record<MoodValue, number> = {
  sad: 1,
  anxious: 2,
  neutral: 3,
  calm: 4,
  happy: 5,
};

function moodFromFeeling(score: number) {
  const boundedScore = Math.min(5, Math.max(1, Math.round(score)));
  return MOODS[boundedScore - 1].value;
}

function moodFromExisting(existing: Checkin | null): MoodValue {
  if (existing?.mood && existing.mood !== 'content') return existing.mood;
  return moodFromFeeling(existing?.feelingScore ?? 3);
}

function IconBadge({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EAF5ED] text-[#108135]" aria-hidden>
      {children}
    </div>
  );
}

function PillIcon() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m8.5 3.5 12 12-5 5-12-12a3.54 3.54 0 0 1 5-5Z" />
      <path d="m13 8-5 5" />
    </svg>
  );
}

function UtensilsIcon() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 3v7" />
      <path d="M4.5 3v4a2.5 2.5 0 0 0 5 0V3" />
      <path d="M7 10v11" />
      <path d="M16 3v18" />
      <path d="M16 3c2.2 1.5 3.5 3.8 3.5 6.5H16" />
    </svg>
  );
}

function SmileIcon() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14.5c1.1 1.4 2.4 2 4 2s2.9-.6 4-2" />
      <path d="M9 9h.01M15 9h.01" />
    </svg>
  );
}

function NotesIcon() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.5h9l3 3V20.5H6z" />
      <path d="M15 3.5v3h3M9 11h6M9 15h6" />
    </svg>
  );
}

type CheckinFormProps = {
  profileId: string;
  elderName: string;
  checkinDate: string;
  existing: Checkin | null;
};

export function CheckinForm({ profileId, elderName, checkinDate, existing }: CheckinFormProps) {
  const [upsertCheckin, upsertState] = useUpsertCheckinMutation();
  const [mood, setMood] = useState<MoodValue>(() => moodFromExisting(existing));
  const [feeling, setFeeling] = useState(() => MOOD_FEELING_SCORES[mood]);
  const [meds, setMeds] = useState<'Yes' | 'No'>(existing?.medicationsTaken === false ? 'No' : 'Yes');
  const [appetite, setAppetite] = useState<CheckinAppetite>(existing?.appetite ?? 'good');
  const [sleep, setSleep] = useState<CheckinQuality>(existing?.sleepQuality ?? 'good');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const nextMood = moodFromExisting(existing);
    setMood(nextMood);
    setFeeling(MOOD_FEELING_SCORES[nextMood]);
    setMeds(existing?.medicationsTaken === false ? 'No' : 'Yes');
    setAppetite(existing?.appetite ?? 'good');
    setSleep(existing?.sleepQuality ?? 'good');
    setNotes(existing?.notes ?? '');
  }, [existing]);

  const hasExisting = existing != null;

  function selectMood(nextMood: MoodValue) {
    setMood(nextMood);
    setFeeling(MOOD_FEELING_SCORES[nextMood]);
  }

  function selectFeeling(nextFeeling: number) {
    setFeeling(nextFeeling);
    setMood(moodFromFeeling(nextFeeling));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    try {
      await upsertCheckin({
        profileId,
        checkinDate,
        feelingScore: feeling,
        medicationsTaken: meds === 'Yes',
        appetite,
        sleepQuality: sleep,
        mood,
        notes,
      }).unwrap();
    } catch (submitError) {
      setError(getCheckinErrorMessage(submitError));
    }
  }

  const selectedFeeling = FEELING_OPTIONS.find((item) => item.score === feeling) ?? FEELING_OPTIONS[2];

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <p className="rounded-xl border border-[#C45C4A]/30 bg-[#FFF8F6] px-4 py-3 text-sm text-[#7A3D32]" role="alert">
          {error}
        </p>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-[#DCE8E0] bg-gradient-to-br from-[#F6FBF7] via-white to-[#EEF8F1] p-5 sm:p-7 lg:p-8">
        <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(390px,0.88fr)] lg:gap-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#108135]">Caregiver check-in</p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.035em] text-[#102A1E] sm:text-4xl">
              How is {elderName} doing today?
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#6C8175] sm:text-base">
              Stay updated with daily check-ins, health observations, and care notes from your caregiver.
            </p>
          </div>

          <div className="border-t border-[#DCE8E0] pt-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <h2 className="font-display text-xl font-medium text-[#1A2E22]">How is {elderName} feeling?</h2>
            <div className="mt-4 grid max-w-[380px] grid-cols-5 gap-2 sm:gap-2.5" role="group" aria-label={`${elderName}'s feeling`}>
              {FEELING_OPTIONS.map((item) => (
                <button
                  key={item.score}
                  type="button"
                  onClick={() => selectFeeling(item.score)}
                  className={`group flex aspect-square h-auto w-full items-center justify-center rounded-xl border-2 text-[38px] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_18px_rgba(16,129,53,0.14)] sm:text-[43px] ${
                    feeling === item.score
                      ? 'border-[#108135] bg-[#EAF5ED] ring-2 ring-[#108135]/20'
                      : 'border-[#DCE8E0] bg-white hover:border-[#108135]'
                  }`}
                  aria-label={`${item.label}, ${item.score} out of 5`}
                  aria-pressed={feeling === item.score}
                >
                  <span aria-hidden className="checkin-emoji transition-transform duration-200 group-hover:scale-110">{item.emoji}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-[#6C8175]">{selectedFeeling.label} · {mood[0].toUpperCase() + mood.slice(1)} mood</p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
          <IconBadge><PillIcon /></IconBadge>
          <h2 className="mt-4 font-display text-xl font-medium text-[#1A2E22]">Medications taken today?</h2>
          <p className="mt-1 text-sm leading-6 text-[#82958A]">Confirm if all scheduled medications were taken as planned.</p>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Medications taken today">
            {MED_TOGGLES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setMeds(value)}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
                  meds === value
                    ? 'bg-[#108135] text-white shadow-sm hover:bg-[#0B722F]'
                    : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
                }`}
                aria-pressed={meds === value}
              >
                {meds === value && value === 'Yes' ? '✓ ' : ''}{value}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
          <IconBadge><UtensilsIcon /></IconBadge>
          <h2 className="mt-4 font-display text-xl font-medium text-[#1A2E22]">Eating and sleeping habits</h2>
          <p className="mt-1 text-sm leading-6 text-[#82958A]">How did they eat and sleep today?</p>
          <ChoiceGroup label="How was their appetite?" value={appetite} options={LEVELS} onChange={(value) => setAppetite(value.toLowerCase() as CheckinAppetite)} />
          <div className="mt-4 border-t border-[#E8F0EA] pt-4">
            <ChoiceGroup label="How did they sleep?" value={sleep} options={LEVELS} onChange={(value) => setSleep(value.toLowerCase() as CheckinQuality)} />
          </div>
        </section>

        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
          <IconBadge><SmileIcon /></IconBadge>
          <h2 className="mt-4 font-display text-xl font-medium text-[#1A2E22]">Mood today?</h2>
          <p className="mt-1 text-sm leading-6 text-[#82958A]">Overall mood and emotional wellbeing.</p>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Mood today">
            {MOODS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => selectMood(item.value)}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  mood === item.value
                    ? 'border border-[#108135] bg-[#108135] text-white shadow-sm'
                    : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
                }`}
                aria-pressed={mood === item.value}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-[#F3FAF5] px-4 py-3 text-sm leading-5 text-[#61786A]">
            <svg className="h-5 w-5 shrink-0 text-[#108135]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M9 14.5c.9.9 1.9 1.3 3 1.3s2.1-.4 3-1.3M9.5 9.8v.1M14.5 9.8v.1" strokeLinecap="round" /></svg>
            <span>Today&apos;s mood helps track emotional wellbeing over time.</span>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
        <div className="flex items-start gap-4">
          <IconBadge><NotesIcon /></IconBadge>
          <div>
            <h2 className="font-display text-xl font-medium text-[#1A2E22]">Additional notes for the care circle</h2>
            <p className="mt-1 text-sm leading-6 text-[#82958A]">Share any observations, concerns, or updates from today.</p>
          </div>
        </div>
        <textarea
          id="checkin-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={4}
          className="mt-5 w-full resize-y rounded-xl border border-[#DCE8E0] bg-white px-4 py-3 text-sm text-[#20362C] outline-none placeholder:text-[#9AA9A0] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20"
          placeholder="A sweet moment, a concern, or something to share with family..."
        />
        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={upsertState.isLoading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#108135] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            <span aria-hidden>▣</span>
            {upsertState.isLoading ? 'Saving...' : hasExisting ? 'Update check-in' : "Save today's check-in"}
          </button>
        </div>
      </section>
    </form>
  );
}

function ChoiceGroup<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly string[]; onChange: (value: string) => void }) {
  return (
    <div className="mt-5">
      <p className="text-sm font-medium text-[#344B3D]">{label}</p>
      <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => {
          const optionValue = option.toLowerCase();
          const isSelected = value === optionValue;

          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                isSelected
                  ? 'bg-[#108135] text-white shadow-sm'
                  : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
              }`}
              aria-pressed={isSelected}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
