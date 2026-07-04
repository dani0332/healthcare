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

      if (systolic > 180 || diastolic > 120) {
        return { bucket: 'crisis', label: 'Crisis', tone: 'purple' };
      }
      if (isExpectedReading(vital.notes)) {
        return { bucket: 'expected', label: 'Within expected range', tone: 'green' };
      }
      if (systolic >= 140 || diastolic >= 90) {
        return { bucket: 'stage2', label: 'High (Stage 2)', tone: 'red' };
      }
      if (systolic >= 130 || diastolic >= 80) {
        return { bucket: 'stage1', label: 'High (Stage 1)', tone: 'amber' };
      }
      if (systolic >= 120) {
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

      if (mgDl < 70) {
        return { bucket: 'low', label: 'Low', tone: 'blue' };
      }

      if (fasting) {
        if (mgDl < 100) return { bucket: 'normal', label: 'Normal (fasting)', tone: 'green' };
        if (mgDl < 126) return { bucket: 'pre', label: 'Prediabetes range', tone: 'amber' };
        return { bucket: 'high', label: 'High (fasting)', tone: 'red' };
      }

      if (mgDl < 140) return { bucket: 'normal', label: 'Normal', tone: 'green' };
      if (mgDl < 200) return { bucket: 'pre', label: 'Elevated', tone: 'amber' };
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
