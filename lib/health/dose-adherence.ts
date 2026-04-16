import { addDaysYmd, formatLocalYmd } from "@/lib/parse-local-date";

export type DoseRow = {
  medication_id: string;
  scheduled_date: string;
  taken: boolean | null;
  skip_reason: string | null;
  taken_at: string | null;
};

export type DayAdherence = "none" | "partial" | "full" | "future";

export function adherenceForDay(
  scheduledYmd: string,
  todayYmd: string,
  activeMedIds: string[],
  doses: DoseRow[],
): DayAdherence {
  if (scheduledYmd > todayYmd) return "future";
  if (activeMedIds.length === 0) return "full";

  const dayDoses = doses.filter((d) => d.scheduled_date === scheduledYmd);
  const byMed = new Map(dayDoses.map((d) => [d.medication_id, d]));

  let taken = 0;
  for (const id of activeMedIds) {
    const row = byMed.get(id);
    if (row?.taken === true) taken += 1;
  }

  if (taken === activeMedIds.length) return "full";
  if (taken > 0) return "partial";
  return "none";
}

/** Strict streak: consecutive calendar days ending `endYmd` where every active med was taken that day. */
export function adherenceStreakEndingOn(
  endYmd: string,
  todayYmd: string,
  activeMedIds: string[],
  doses: DoseRow[],
  maxDays = 365,
): number {
  if (activeMedIds.length === 0) return 0;
  let streak = 0;
  let cursor = endYmd;
  for (let i = 0; i < maxDays; i++) {
    if (cursor > todayYmd) {
      cursor = addDaysYmd(cursor, -1);
      continue;
    }
    const a = adherenceForDay(cursor, todayYmd, activeMedIds, doses);
    if (a !== "full") break;
    streak += 1;
    cursor = addDaysYmd(cursor, -1);
  }
  return streak;
}

export function motivationalForStreak(streak: number, allTakenToday: boolean): string {
  if (!allTakenToday) {
    return "Finish today’s doses to keep your streak glowing.";
  }
  if (streak >= 14) return "Wonderful consistency — your care circle can feel the difference.";
  if (streak >= 7) return "A full week of steady care. That is something to celebrate.";
  if (streak >= 3) return "You are building a healthy rhythm. Keep it up.";
  return "Every dose logged is peace of mind for the whole family.";
}

/** ISO week: Sunday = 0 … Saturday = 6 for current week containing `ref`. */
export function weekDatesContaining(ref: Date): string[] {
  const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const dow = start.getDay();
  start.setDate(start.getDate() - dow);
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    out.push(formatLocalYmd(d));
  }
  return out;
}

export function isFutureYmd(ymd: string, todayYmd: string) {
  return ymd > todayYmd;
}
