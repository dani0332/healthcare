'use client';

import { useEffect, useState } from 'react';
import { FEELING_OPTIONS, getCheckinErrorMessage } from '@/lib/checkins';
import { useUpsertCheckinMutation } from '@/store/api/checkinsApi';
import type { Checkin, CheckinAppetite, CheckinMood, CheckinQuality } from '@/types/checkins';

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
    <div className="space-y-5">
      <section>
        <h2 className="font-display text-xl text-[#1A2E22]">How is {elderName} feeling?</h2>
        <div className="mt-4 flex flex-wrap justify-start gap-3 px-1">
          {FEELING_OPTIONS.map((item) => (
            <button
              key={item.score}
              type="button"
              onClick={() => setFeeling(item.score)}
              className={`group flex h-16 w-16 items-center justify-center rounded-xl border-2 text-[44px] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_18px_rgba(16,129,53,0.14)] sm:h-[72px] sm:w-[72px] sm:text-[50px] ${
                feeling === item.score
                  ? 'border-[#108135] bg-[#EAF5ED] ring-2 ring-[#108135]/20'
                  : 'border-[#DCE8E0] bg-white hover:border-[#108135]'
              }`}
              aria-label={item.label}
            >
              <span aria-hidden className="checkin-emoji transition-transform duration-200 group-hover:scale-110">{item.emoji}</span>
            </button>
          ))}
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-[#DCE8E0] bg-white p-4 sm:p-6">
        {error ? (
          <p className="rounded-lg border border-[#C45C4A]/30 bg-[#FFF8F6] px-3 py-2 text-sm text-[#7A3D32]">{error}</p>
        ) : null}

        <section>
        <h2 className="font-display text-lg text-[#1A2E22]">Medications taken today?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {MED_TOGGLES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMeds(value)}
              className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
                meds === value ? 'bg-[#108135] text-white' : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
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
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                appetite === value.toLowerCase() ? 'bg-[#108135] text-white' : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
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
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                sleep === value.toLowerCase() ? 'bg-[#108135] text-white' : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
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
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                mood === item.value
                  ? 'border border-[#108135] bg-[#108135] text-white'
                  : 'border border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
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
          className="mt-2 w-full rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 text-sm text-[#20362C] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20"
          placeholder="A sweet moment, a concern, or something to share with family..."
        />
      </section>

        <button
          type="submit"
          disabled={upsertState.isLoading}
          className="w-full rounded-lg bg-[#108135] py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {upsertState.isLoading ? 'Saving...' : hasExisting ? 'Update check-in' : "Save today's check-in"}
        </button>
      </form>
    </div>
  );
}
