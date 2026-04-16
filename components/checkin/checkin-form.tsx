"use client";

import { logCheckin } from "@/app/actions/checkin";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const FEELINGS = [
  { score: 1, emoji: "😢", label: "Very low" },
  { score: 2, emoji: "😕", label: "Low" },
  { score: 3, emoji: "😐", label: "Okay" },
  { score: 4, emoji: "🙂", label: "Good" },
  { score: 5, emoji: "😊", label: "Great" },
] as const;

const MED_TOGGLES = ["Yes", "No"] as const;
const LEVELS = ["Poor", "Fair", "Good", "Excellent"] as const;
const MOODS = ["Sad", "Anxious", "Neutral", "Calm", "Happy"] as const;

type Existing = {
  feeling_score: number;
  medications_taken: boolean;
  appetite: string;
  sleep_quality: string;
  mood: string;
  notes: string | null;
} | null;

type Props = {
  profileId: string;
  elderName: string;
  checkinDate: string;
  existing: Existing;
};

export function CheckinForm({ profileId, elderName, checkinDate, existing }: Props) {
  const router = useRouter();
  const [feeling, setFeeling] = useState(existing?.feeling_score ?? 3);
  const [meds, setMeds] = useState<"Yes" | "No">(existing?.medications_taken === false ? "No" : "Yes");
  const [appetite, setAppetite] = useState(existing?.appetite ?? "Good");
  const [sleep, setSleep] = useState(existing?.sleep_quality ?? "Good");
  const [mood, setMood] = useState(existing?.mood ?? "Neutral");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const hasExisting = existing != null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await logCheckin({
        profileId,
        checkinDate,
        feelingScore: feeling,
        medicationsTaken: meds === "Yes",
        appetite,
        sleepQuality: sleep,
        mood,
        notes,
      });
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-8 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
      {error ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
      ) : null}

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">How is {elderName} feeling?</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
          {FEELINGS.map((f) => (
            <button
              key={f.score}
              type="button"
              onClick={() => setFeeling(f.score)}
              className={`flex h-[52px] w-[52px] items-center justify-center rounded-2xl border-2 text-[28px] transition-all sm:h-14 sm:w-14 sm:text-[32px] ${
                feeling === f.score
                  ? "border-[#7BAE8A] bg-[#EBF4EE] shadow-md ring-2 ring-[#7BAE8A]/30"
                  : "border-[#E8E0D8] bg-[#FDF8F4] hover:border-[#F2A97E]/45"
              }`}
              aria-label={f.label}
            >
              <span aria-hidden>{f.emoji}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">Medications taken today?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {MED_TOGGLES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMeds(m)}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
                meds === m ? "bg-[#7BAE8A] text-white shadow-sm" : "border border-[#E8E0D8] bg-[#FDF8F4] text-[#5C6D5F]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">How was their appetite?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setAppetite(l)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                appetite === l ? "bg-[#F2A97E] text-white" : "border border-[#E8E0D8] bg-white text-[#5C6D5F]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">How did they sleep?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setSleep(l)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                sleep === l ? "bg-[#A89CC8] text-white" : "border border-[#E8E0D8] bg-white text-[#5C6D5F]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg text-[#1A2E22]">Mood today?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {MOODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMood(m)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                mood === m ? "border-2 border-[#7BAE8A] bg-[#EBF4EE] text-[#2d5c3d]" : "border border-[#E8E0D8] bg-[#FDF8F4] text-[#5C6D5F]"
              }`}
            >
              {m}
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
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          className="mt-2 w-full rounded-2xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
          placeholder="A sweet moment, a concern, or something to share with family…"
        />
      </section>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-2xl bg-[#7BAE8A] py-3.5 text-base font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {hasExisting ? "Update check-in" : "Save today's check-in"}
      </button>
    </form>
  );
}
