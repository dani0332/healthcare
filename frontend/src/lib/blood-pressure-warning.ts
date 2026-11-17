import { classifyBloodPressureReading, isExpectedVitalReading } from './vitals';
import type { Vital } from '@/types/vitals';

/** How many consecutive readings must be above normal before the warning appears. */
export const BP_RUN_LENGTH = 3;

/** Past this, a run is history rather than something to act on now. */
const RECENT_DAYS = 30;

export type BloodPressureWarningState = {
  /** The dismissal key for this run: the newest reading in it. */
  key: string;
  reading: string;
  bucket: string;
  label: string;
};

function isElevated(vital: Vital) {
  if (vital.systolic == null || vital.diastolic == null) return false;
  const { bucket } = classifyBloodPressureReading(vital.systolic, vital.diastolic);
  // A reading the caregiver marked as expected for this person is theirs to judge — except
  // a crisis reading, which is never "expected".
  if (bucket !== 'crisis' && isExpectedVitalReading(vital.notes)) return false;
  return bucket === 'elevated' || bucket === 'high' || bucket === 'crisis';
}

/**
 * Whether to warn about blood pressure, given the readings and what has been dismissed.
 *
 * Two rules, both asked for explicitly:
 *
 * 1. The warning appears only when the last three readings are all above normal. A single
 *    high reading is not a pattern, and two could be a cuff that needs recalibrating.
 *
 * 2. Dismissing it keeps it away until three further elevated readings have been taken.
 *    That is enforced by checking whether the dismissed reading is still among the newest
 *    three: while it is, fewer than three new readings exist, so nothing is shown. Once it
 *    falls out of that window, three newer readings have arrived and the warning returns.
 *
 * Keying on the newest reading alone would have brought it back after a single new reading,
 * which is the behaviour this replaces.
 */
export function resolveBloodPressureWarning(
  vitals: Vital[],
  dismissedKeys: Set<string>,
  now: Date = new Date(),
): BloodPressureWarningState | null {
  const readings = vitals
    .filter((vital) => vital.vitalType === 'blood_pressure' && vital.systolic != null && vital.diastolic != null)
    .filter((vital) => {
      const measuredAt = new Date(vital.measuredAt).getTime();
      return Number.isFinite(measuredAt) && now.getTime() - measuredAt <= RECENT_DAYS * 24 * 60 * 60 * 1000;
    })
    .sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime());

  if (readings.length < BP_RUN_LENGTH) return null;

  const run = readings.slice(0, BP_RUN_LENGTH);
  if (!run.every(isElevated)) return null;

  // While a dismissed reading is still inside the window, fewer than three new readings have
  // been taken since it was dismissed.
  if (run.some((vital) => dismissedKeys.has(keyFor(vital)))) return null;

  const newest = run[0];
  const classification = classifyBloodPressureReading(newest.systolic as number, newest.diastolic as number);

  return {
    key: keyFor(newest),
    reading: `${newest.systolic}/${newest.diastolic} mmHg`,
    bucket: classification.bucket,
    label: classification.label,
  };
}

export function keyFor(vital: Vital) {
  return `bp-warning-${vital.id}`;
}
