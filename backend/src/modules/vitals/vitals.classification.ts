import { BloodSugarContext, BloodSugarUnit, VitalType } from '../shared/enums/domain.enums';

type VitalLike = {
  vitalType: VitalType;
  systolic?: number | null;
  diastolic?: number | null;
  heartRate?: number | null;
  bloodSugarValue?: number | null;
  bloodSugarUnit?: BloodSugarUnit | null;
  bloodSugarContext?: BloodSugarContext | null;
  weightValue?: number | null;
  weightUnit?: string | null;
  temperatureValue?: number | null;
  temperatureUnit?: string | null;
  oxygenSaturation?: number | null;
  notes?: string | null;
};

export type VitalClassificationTone = 'green' | 'amber' | 'red' | 'blue' | 'purple' | 'slate';

/**
 * The numeric cut-offs behind every classification.
 *
 * Extracted so they can be edited from the admin console under `settings.clinical`. The
 * defaults are the ACC/AHA blood-pressure categories and ADA glucose ranges this file has
 * always used; `setActiveVitalThresholds` swaps in the configured values.
 */
export type VitalThresholds = {
  bpCrisisSystolic: number;
  bpCrisisDiastolic: number;
  bpStage2Systolic: number;
  bpStage2Diastolic: number;
  bpStage1Systolic: number;
  bpStage1Diastolic: number;
  bpElevatedSystolic: number;
  glucoseLowMgDl: number;
  glucoseFastingNormalMaxMgDl: number;
  glucoseFastingPreMaxMgDl: number;
  glucoseRandomNormalMaxMgDl: number;
  glucoseRandomPreMaxMgDl: number;
};

export const DEFAULT_VITAL_THRESHOLDS: VitalThresholds = {
  bpCrisisSystolic: 180,
  bpCrisisDiastolic: 120,
  bpStage2Systolic: 140,
  bpStage2Diastolic: 90,
  bpStage1Systolic: 130,
  bpStage1Diastolic: 80,
  bpElevatedSystolic: 120,
  glucoseLowMgDl: 70,
  glucoseFastingNormalMaxMgDl: 100,
  glucoseFastingPreMaxMgDl: 126,
  glucoseRandomNormalMaxMgDl: 140,
  glucoseRandomPreMaxMgDl: 200,
};

let ACTIVE_THRESHOLDS: VitalThresholds = { ...DEFAULT_VITAL_THRESHOLDS };

/**
 * Swaps in admin-configured thresholds. Pushed from `VitalThresholdsService` rather than
 * pulled, so `classifyVital` stays synchronous for its callers and its tests. A partial or
 * failed load leaves the clinical defaults in place — the one direction it is safe to fail.
 */
export function setActiveVitalThresholds(thresholds: Partial<VitalThresholds> | null | undefined) {
  ACTIVE_THRESHOLDS = { ...DEFAULT_VITAL_THRESHOLDS, ...(thresholds ?? {}) };
}

export function getActiveVitalThresholds(): VitalThresholds {
  return ACTIVE_THRESHOLDS;
}

export type VitalClassification = {
  bucket: string;
  label: string;
  tone: VitalClassificationTone;
};

function bloodSugarMgDl(value: number, unit: BloodSugarUnit | null | undefined) {
  return unit === BloodSugarUnit.MMOL_L ? value * 18 : value;
}

function temperatureFahrenheit(value: number, unit: string | null | undefined) {
  const normalized = unit?.trim().toUpperCase();
  if (normalized === 'C' || normalized === '°C') {
    return value * (9 / 5) + 32;
  }

  return value;
}

function isExpectedReading(notes: string | null | undefined) {
  return (notes ?? '').trimStart().toLowerCase().startsWith('[expected]');
}

export function classifyVital(vital: VitalLike): VitalClassification | null {
  switch (vital.vitalType) {
    case VitalType.BLOOD_PRESSURE: {
      const systolic = vital.systolic ?? null;
      const diastolic = vital.diastolic ?? null;
      if (systolic == null || diastolic == null) {
        return null;
      }

      const t = ACTIVE_THRESHOLDS;
      if (systolic > t.bpCrisisSystolic || diastolic > t.bpCrisisDiastolic) {
        return { bucket: 'crisis', label: 'Crisis', tone: 'purple' };
      }
      if (isExpectedReading(vital.notes)) {
        return { bucket: 'expected', label: 'Within expected range', tone: 'green' };
      }
      if (systolic >= t.bpStage2Systolic || diastolic >= t.bpStage2Diastolic) {
        return { bucket: 'stage2', label: 'High (Stage 2)', tone: 'red' };
      }
      if (systolic >= t.bpStage1Systolic || diastolic >= t.bpStage1Diastolic) {
        return { bucket: 'stage1', label: 'High (Stage 1)', tone: 'amber' };
      }
      if (systolic >= t.bpElevatedSystolic) {
        return { bucket: 'elevated', label: 'Elevated', tone: 'amber' };
      }
      return { bucket: 'normal', label: 'Normal', tone: 'green' };
    }
    case VitalType.BLOOD_SUGAR: {
      const value = vital.bloodSugarValue ?? null;
      if (value == null) {
        return null;
      }

      const mgDl = bloodSugarMgDl(value, vital.bloodSugarUnit);
      const fasting = vital.bloodSugarContext === BloodSugarContext.FASTING;

      if (isExpectedReading(vital.notes)) {
        return { bucket: 'expected', label: 'Within expected range', tone: 'green' };
      }

      const g = ACTIVE_THRESHOLDS;
      if (mgDl < g.glucoseLowMgDl) {
        return { bucket: 'low', label: 'Low', tone: 'blue' };
      }

      if (fasting) {
        if (mgDl < g.glucoseFastingNormalMaxMgDl) return { bucket: 'normal', label: 'Normal (fasting)', tone: 'green' };
        if (mgDl < g.glucoseFastingPreMaxMgDl) return { bucket: 'pre', label: 'Prediabetes range', tone: 'amber' };
        return { bucket: 'high', label: 'High (fasting)', tone: 'red' };
      }

      if (mgDl < g.glucoseRandomNormalMaxMgDl) return { bucket: 'normal', label: 'Normal', tone: 'green' };
      if (mgDl < g.glucoseRandomPreMaxMgDl) return { bucket: 'pre', label: 'Elevated', tone: 'amber' };
      return { bucket: 'high', label: 'High', tone: 'red' };
    }
    case VitalType.OXYGEN: {
      const value = vital.oxygenSaturation ?? null;
      if (value == null) {
        return null;
      }

      if (value < 90) return { bucket: 'critical', label: 'Very low oxygen', tone: 'red' };
      if (value < 95) return { bucket: 'watch', label: 'Below target', tone: 'amber' };
      return { bucket: 'normal', label: 'Within target', tone: 'green' };
    }
    case VitalType.TEMPERATURE: {
      const value = vital.temperatureValue ?? null;
      if (value == null) {
        return null;
      }

      const fahrenheit = temperatureFahrenheit(value, vital.temperatureUnit);
      if (fahrenheit >= 103) return { bucket: 'critical', label: 'High fever', tone: 'red' };
      if (fahrenheit >= 100.4) return { bucket: 'fever', label: 'Fever range', tone: 'amber' };
      if (fahrenheit < 95) return { bucket: 'low', label: 'Low temperature', tone: 'blue' };
      return { bucket: 'normal', label: 'Expected range', tone: 'green' };
    }
    case VitalType.HEART_RATE: {
      const value = vital.heartRate ?? null;
      if (value == null) {
        return null;
      }

      if (value < 40) return { bucket: 'critical_low', label: 'Critically low', tone: 'red' };
      if (value > 130) return { bucket: 'critical_high', label: 'Critically high', tone: 'red' };
      if (value < 60) return { bucket: 'low', label: 'Below resting range', tone: 'blue' };
      if (value <= 100) return { bucket: 'normal', label: 'Expected resting range', tone: 'green' };
      return { bucket: 'high', label: 'Above resting range', tone: 'amber' };
    }
    case VitalType.WEIGHT:
      return vital.weightValue == null ? null : { bucket: 'tracked', label: 'Tracked', tone: 'slate' };
    default:
      return null;
  }
}

export function formatVitalDisplayValue(vital: VitalLike) {
  switch (vital.vitalType) {
    case VitalType.BLOOD_PRESSURE:
      return vital.systolic != null && vital.diastolic != null ? `${vital.systolic}/${vital.diastolic} mmHg` : 'Blood pressure';
    case VitalType.BLOOD_SUGAR:
      return vital.bloodSugarValue != null
        ? `${vital.bloodSugarValue} ${vital.bloodSugarUnit ?? BloodSugarUnit.MG_DL}`
        : 'Blood sugar';
    case VitalType.WEIGHT:
      return vital.weightValue != null ? `${vital.weightValue} ${vital.weightUnit ?? 'lbs'}` : 'Weight';
    case VitalType.OXYGEN:
      return vital.oxygenSaturation != null ? `${vital.oxygenSaturation}% SpO2` : 'Oxygen saturation';
    case VitalType.TEMPERATURE:
      return vital.temperatureValue != null ? `${vital.temperatureValue} ${vital.temperatureUnit ?? 'F'}` : 'Temperature';
    case VitalType.HEART_RATE:
      return vital.heartRate != null ? `${vital.heartRate} bpm` : 'Heart rate';
    default:
      return 'Vital reading';
  }
}
