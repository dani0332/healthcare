'use client';

import { useEffect, useState } from 'react';
import { getCheckinErrorMessage } from '@/lib/checkins';
import { useUpsertCheckinMutation } from '@/store/api/checkinsApi';
import type { Checkin, CheckinAppetite, CheckinMood, CheckinQuality } from '@/types/checkins';

const FEELINGS = [
  { score: 1, label: 'Very low' },
  { score: 2, label: 'Low' },
  { score: 3, label: 'Okay' },
  { score: 4, label: 'Good' },
  { score: 5, label: 'Great' },
] as const;

const MED_TOGGLES = ['Yes', 'No'] as const;
const LEVELS = ['Poor', 'Fair', 'Good', 'Excellent'] as const;
const MOODS: { label: string; value: Exclude<CheckinMood, 'content'> }[] = [
  { label: 'Sad', value: 'sad' },
  { label: 'Anxious', value: 'anxious' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Calm', value: 'calm' },
  { label: 'Happy', value: 'happy' },
];

type CheckinFormProps = {
  profileId: string;
  elderName: string;
  checkinDate: string;
  existing: Checkin | null;
};

export function CheckinForm({ profileId, elderName, checkinDate, existing }: CheckinFormProps) {
  const [upsertCheckin, upsertState] = useUpsertCheckinMutation();
  const [feeling, setFeeling] = useState(existing?.feelingScore ?? 3);
  const [meds, setMeds] = useState<'Yes' | 'No'>(existing?.medicationsTaken === false ? 'No' : 'Yes');
  const [appetite, setAppetite] = useState<CheckinAppetite>(existing?.appetite ?? 'good');
  const [sleep, setSleep] = useState<CheckinQuality>(existing?.sleepQuality ?? 'good');
  const [mood, setMood] = useState<Exclude<CheckinMood, 'content'>>(
    existing?.mood === 'content' ? 'calm' : ((existing?.mood as Exclude<CheckinMood, 'content'> | null) ?? 'neutral'),
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFeeling(existing?.feelingScore ?? 3);
    setMeds(existing?.medicationsTaken === false ? 'No' : 'Yes');
    setAppetite(existing?.appetite ?? 'good');
    setSleep(existing?.sleepQuality ?? 'good');
    setMood(existing?.mood === 'content' ? 'calm' : ((existing?.mood as Exclude<CheckinMood, 'content'> | null) ?? 'neutral'));
    setNotes(existing?.notes ?? '');
  }, [existing]);

  const hasExisting = existing != null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    try {
      await upsertCheckin({
        profileId,
        checkinDate,
        feelingScore: feeling,
        medicationsTaken: meds === 'Yes',
        appetite: appetite.toLowerCase() as 'poor' | 'fair' | 'good' | 'excellent',
        sleepQuality: sleep.toLowerCase() as 'poor' | 'fair' | 'good' | 'excellent',
        mood,
        notes,
      }).unwrap();
    } catch (submitError) {
      setError(getCheckinErrorMessage(submitError));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
      ) : null}

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">How is {elderName} feeling?</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
          {FEELINGS.map((item) => (
            <button
              key={item.score}
              type="button"
              onClick={() => setFeeling(item.score)}
              className={`flex h-[52px] w-[52px] items-center justify-center rounded-2xl border-2 text-[28px] transition-all sm:h-14 sm:w-14 sm:text-[32px] ${
                feeling === item.score
                  ? 'border-[#7BAE8A] bg-[#EBF4EE] shadow-md ring-2 ring-[#7BAE8A]/30'
                  : 'border-[#7BAE8A]/35 bg-white hover:border-[#7BAE8A]'
              }`}
              aria-label={item.label}
            >
              <span aria-hidden>{item.score}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">Medications taken today?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {MED_TOGGLES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMeds(value)}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
                meds === value ? 'bg-[#7BAE8A] text-white shadow-sm' : 'border border-[#7BAE8A]/40 bg-white text-[#45785A] hover:bg-[#EBF4EE]'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">How was their appetite?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAppetite(value.toLowerCase() as CheckinAppetite)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                appetite === value.toLowerCase() ? 'bg-[#7BAE8A] text-white shadow-sm' : 'border border-[#7BAE8A]/40 bg-white text-[#45785A] hover:bg-[#EBF4EE]'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">How did they sleep?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setSleep(value.toLowerCase() as CheckinQuality)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                sleep === value.toLowerCase() ? 'bg-[#7BAE8A] text-white shadow-sm' : 'border border-[#7BAE8A]/40 bg-white text-[#45785A] hover:bg-[#EBF4EE]'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">Mood today?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {MOODS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setMood(item.value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                mood === item.value
                  ? 'border border-[#7BAE8A] bg-[#7BAE8A] text-white shadow-sm'
                  : 'border border-[#7BAE8A]/40 bg-white text-[#45785A] hover:bg-[#EBF4EE]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <label className="font-display text-lg text-[#1A2E22]" htmlFor="checkin-notes">
          Anything else for the care circle?
        </label>
        <textarea
          id="checkin-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={4}
          className="mt-2 w-full rounded-2xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
          placeholder="A sweet moment, a concern, or something to share with family..."
        />
      </section>

      <button
        type="submit"
        disabled={upsertState.isLoading}
        className="w-full rounded-2xl bg-[#7BAE8A] py-3.5 text-base font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {upsertState.isLoading ? 'Saving...' : hasExisting ? 'Update check-in' : "Save today's check-in"}
      </button>
    </form>
  );
}
