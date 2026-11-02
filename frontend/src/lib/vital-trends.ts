import { classifyBloodPressureReading, classifyBloodSugarReading, getVitalTypeLabel, isExpectedVitalReading } from './vitals';
import type { Vital, VitalType } from '@/types/vitals';

/**
 * Spotting a vital that is trending the wrong way.
 *
 * Deliberately conservative. The brief asked for thresholds and trend criteria "rather than
 * triggering an alert for every minor increase", and an alert that fires often is an alert
 * people learn to close without reading — which is worse than no alert, because it also
 * trains them past the one that mattered.
 *
 * So: a run of consecutive readings, all of them above a published clinical threshold, and
 * recent enough to still describe how someone is now. One reading above the line is not a
 * trend; two could be a cuff that needs recalibrating.
 *
 * It states what was measured and leaves the conclusion to a clinician. It does not say
 * anybody has hypertension, and it does not tell anybody to change a medication.
 */

/** How many consecutive readings must be above the threshold. */
const RUN_LENGTH = 3;

/** How far back a run still counts as current. */
const RECENCY_DAYS = 30;

export type VitalTrendAlert = {
  /** Stable across renders and reloads, so dismissing one keeps it dismissed. */
  key: string;
  vitalType: VitalType;
  title: string;
  detail: string;
};

/** Buckets that count as "above the line" for a trend. */
const CONCERNING = new Set(['elevated', 'high', 'crisis']);

function concerningBucket(vital: Vital): string | null {
  // A reading the caregiver marked as expected for this person is theirs to judge, not
  // something to raise again — except a crisis reading, which is never "expected".
  if (vital.vitalType === 'blood_pressure') {
    if (vital.systolic == null || vital.diastolic == null) return null;
    const { bucket } = classifyBloodPressureReading(vital.systolic, vital.diastolic);
    if (bucket !== 'crisis' && isExpectedVitalReading(vital.notes)) return null;
    return CONCERNING.has(bucket) ? bucket : null;
  }

  if (vital.vitalType === 'blood_sugar') {
    if (vital.bloodSugarValue == null) return null;
    if (isExpectedVitalReading(vital.notes)) return null;
    const { bucket } = classifyBloodSugarReading(vital.bloodSugarValue, vital.bloodSugarUnit, vital.bloodSugarContext);
    return CONCERNING.has(bucket) ? bucket : null;
  }

  return null;
}

function describeThreshold(vitalType: VitalType) {
  if (vitalType === 'blood_pressure') return '120 systolic or above';
  if (vitalType === 'blood_sugar') return 'above the normal range';
  return 'above the normal range';
}

/**
 * Alerts for the vitals in `vitals`, newest first.
 *
 * Only blood pressure and blood sugar, because those are the two with published thresholds
 * already encoded in this app. Weight, temperature and oxygen have no trend rule here rather
 * than a guessed one.
 */
export function detectVitalTrendAlerts(vitals: Vital[], now: Date = new Date()): VitalTrendAlert[] {
  const byType = new Map<VitalType, Vital[]>();

  for (const vital of vitals) {
    if (vital.vitalType !== 'blood_pressure' && vital.vitalType !== 'blood_sugar') continue;
    const measuredAt = new Date(vital.measuredAt).getTime();
    if (!Number.isFinite(measuredAt)) continue;
    if (now.getTime() - measuredAt > RECENCY_DAYS * 24 * 60 * 60 * 1000) continue;

    const list = byType.get(vital.vitalType) ?? [];
    list.push(vital);
    byType.set(vital.vitalType, list);
  }

  const alerts: VitalTrendAlert[] = [];

  for (const [vitalType, list] of byType) {
    const ordered = [...list].sort(
      (left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime(),
    );

    if (ordered.length < RUN_LENGTH) continue;

    // The most recent RUN_LENGTH readings, and every one of them above the line. Checking a
    // run anywhere in the history would keep surfacing a bad week from three weeks ago that
    // has since resolved.
    const recent = ordered.slice(0, RUN_LENGTH);
    if (!recent.every((vital) => concerningBucket(vital) !== null)) continue;

    const label = getVitalTypeLabel(vitalType);
    alerts.push({
      // Keyed on the newest reading in the run, so a new reading produces a new alert rather
      // than silently reusing a dismissal from a previous one.
      key: `vital-trend-${vitalType}-${recent[0].id}`,
      vitalType,
      title: `${label} trending high`,
      detail: `The last ${RUN_LENGTH} readings were all ${describeThreshold(vitalType)}. Consider logging a new reading or contacting your care team.`,
    });
  }

  return alerts;
}
