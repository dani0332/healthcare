import type { MedicationDose } from '@/types/medications';

export type DayAdherence = 'none' | 'partial' | 'full' | 'future';

/**
 * The local calendar day a dose belongs to.
 *
 * The server no longer sends a date string — `scheduledAt` carries the instant and the
 * profile owner's offset, and the client formats it. This groups by the **browser's** local
 * day, which is the pre-existing behaviour of this file and one of several reasons it is
 * slated for replacement by a server-computed adherence summary.
 */
function doseLocalYmd(dose: MedicationDose) {
  const instant = dose.scheduledAt ?? dose.takenAt;
  return instant ? formatLocalYmd(new Date(instant)) : null;
}

/** Taken-ness is `takenAt !== null`. The `taken` boolean is gone from the API. */
function isTaken(dose: MedicationDose) {
  return dose.takenAt !== null;
}

export function parseLocalDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

export function formatLocalYmd(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysYmd(ymd: string, deltaDays: number) {
  const base = parseLocalDate(ymd);
  if (Number.isNaN(base.getTime())) return ymd;
  base.setDate(base.getDate() + deltaDays);
  return formatLocalYmd(base);
}

export function weekDatesContaining(reference: Date) {
  const start = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  start.setDate(start.getDate() - start.getDay());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return formatLocalYmd(date);
  });
}

export function adherenceForDay(
  scheduledYmd: string,
  todayYmd: string,
  activeMedicationIds: string[],
  doses: MedicationDose[],
): DayAdherence {
  if (scheduledYmd > todayYmd) return 'future';
  if (activeMedicationIds.length === 0) return 'full';

  const dayDoses = doses.filter((dose) => doseLocalYmd(dose) === scheduledYmd);
  const byMedication = new Map(dayDoses.map((dose) => [dose.medicationId, dose]));
  let taken = 0;

  for (const medicationId of activeMedicationIds) {
    const dose = byMedication.get(medicationId);
    if (dose && isTaken(dose)) taken += 1;
  }

  if (taken === activeMedicationIds.length) return 'full';
  if (taken > 0) return 'partial';
  return 'none';
}

export function adherenceStreakEndingOn(
  endYmd: string,
  todayYmd: string,
  activeMedicationIds: string[],
  doses: MedicationDose[],
  maxDays = 365,
) {
  if (activeMedicationIds.length === 0) return 0;
  let streak = 0;
  let cursor = endYmd;

  for (let index = 0; index < maxDays; index += 1) {
    if (cursor > todayYmd) {
      cursor = addDaysYmd(cursor, -1);
      continue;
    }

    if (adherenceForDay(cursor, todayYmd, activeMedicationIds, doses) !== 'full') break;
    streak += 1;
    cursor = addDaysYmd(cursor, -1);
  }

  return streak;
}

export function motivationalForStreak(streak: number, allTakenToday: boolean) {
  if (!allTakenToday) return "Finish today's doses to keep your streak glowing.";
  if (streak >= 14) return 'Wonderful consistency. Your care circle can feel the difference.';
  if (streak >= 7) return 'A full week of steady care. That is something to celebrate.';
  if (streak >= 3) return 'You are building a healthy rhythm. Keep it up.';
  return 'Every dose logged is peace of mind for the whole family.';
}

export function dotClass(status: DayAdherence) {
  if (status === 'future') return 'bg-[#C9C3BC]';
  if (status === 'full') return 'bg-[#3B6B4E]';
  if (status === 'partial') return 'bg-[#E8B86D]';
  return 'bg-[#E24B4A]';
}
