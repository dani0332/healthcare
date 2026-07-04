import type {
  BloodSugarContext,
  BloodSugarUnit,
  Vital,
  VitalClassification,
  VitalClassificationTone,
  VitalType,
} from '@/types/vitals';

export const vitalTypeOptions: Array<{ value: VitalType; label: string; hint: string }> = [
  { value: 'blood_pressure', label: 'Blood pressure', hint: 'Systolic, diastolic, and pulse' },
  { value: 'blood_sugar', label: 'Blood sugar', hint: 'Glucose value, unit, and context' },
  { value: 'weight', label: 'Weight', hint: 'Track body weight over time' },
  { value: 'spo2', label: 'SpO2', hint: 'Oxygen saturation percentage' },
  { value: 'temperature', label: 'Temperature', hint: 'Body temperature with unit' },
  { value: 'heart_rate', label: 'Heart rate', hint: 'Standalone pulse reading in BPM' },
];

export const bloodSugarUnitOptions: BloodSugarUnit[] = ['mg/dL', 'mmol/L'];
export const bloodSugarContextOptions: Array<{ value: BloodSugarContext; label: string }> = [
  { value: 'fasting', label: 'Fasting' },
  { value: 'post_meal', label: 'After meal' },
  { value: 'random', label: 'Random' },
];
export const weightUnitOptions = ['lbs', 'kg'];
export const temperatureUnitOptions = ['F', 'C'];

const toneClasses: Record<VitalClassificationTone, string> = {
  green: 'bg-[#ebf4ee] text-[#4a7a5c]',
  amber: 'bg-[#fff4e8] text-[#9b6a2b]',
  red: 'bg-[#fdf0f0] text-[#a23b35]',
  blue: 'bg-[#eef5fb] text-[#3a6f91]',
  purple: 'bg-[#f3efff] text-[#6a52a1]',
  slate: 'bg-[#f4f1ec] text-[#6d6257]',
};

const toneDotClasses: Record<VitalClassificationTone, string> = {
  green: 'bg-[#7BAE8A]',
  amber: 'bg-[#E8B86D]',
  red: 'bg-[#E24B4A]',
  blue: 'bg-[#89B8D4]',
  purple: 'bg-[#7B6BAA]',
  slate: 'bg-[#8A9A8D]',
};

const toneHexColors: Record<VitalClassificationTone, string> = {
  green: '#7BAE8A',
  amber: '#E8B86D',
  red: '#E24B4A',
  blue: '#89B8D4',
  purple: '#7B6BAA',
  slate: '#8A9A8D',
};

export type VitalReferenceRange = {
  label: string;
  range: string;
  tone: VitalClassificationTone;
};

export const vitalReferenceRanges: Partial<Record<VitalType, VitalReferenceRange[]>> = {
  blood_pressure: [
    { label: 'Normal', range: '< 120/80', tone: 'green' },
    { label: 'Elevated', range: '120-129 / < 80', tone: 'amber' },
    { label: 'High', range: '>= 130/80', tone: 'red' },
  ],
  blood_sugar: [
    { label: 'Low', range: '< 70 mg/dL', tone: 'blue' },
    { label: 'Normal', range: '70-139 mg/dL', tone: 'green' },
    { label: 'Elevated', range: '140-199 mg/dL', tone: 'amber' },
    { label: 'High', range: '>= 200 mg/dL', tone: 'red' },
  ],
};

const EXPECTED_READING_SENTINEL = '[expected]';

export function isExpectedVitalReading(notes: string | null | undefined) {
  return (notes ?? '').trimStart().toLowerCase().startsWith(EXPECTED_READING_SENTINEL);
}

export function stripExpectedVitalNote(notes: string | null | undefined) {
  const value = notes?.trim();
  if (!value) return '';
  return isExpectedVitalReading(value) ? value.replace(/^\s*\[expected\]\s*/i, '').trim() : value;
}

export function getVitalToneClass(tone: VitalClassificationTone | undefined) {
  return tone ? toneClasses[tone] : toneClasses.slate;
}

export function getVitalDotClass(tone: VitalClassificationTone | undefined) {
  return tone ? toneDotClasses[tone] : toneDotClasses.slate;
}

export function getVitalToneHex(tone: VitalClassificationTone | undefined) {
  return tone ? toneHexColors[tone] : toneHexColors.slate;
}

export function bloodSugarMgDl(value: number, unit: BloodSugarUnit | null | undefined) {
  return unit === 'mmol/L' ? value * 18 : value;
}

export function classifyBloodPressureReading(systolic: number, diastolic: number): VitalClassification {
  if (systolic > 180 || diastolic > 120) {
    return { bucket: 'crisis', label: 'Crisis', tone: 'purple' };
  }
  if (systolic >= 130 || diastolic >= 80) {
    return { bucket: 'high', label: 'High', tone: 'red' };
  }
  if (systolic >= 120) {
    return { bucket: 'elevated', label: 'Elevated', tone: 'amber' };
  }
  return { bucket: 'normal', label: 'Normal', tone: 'green' };
}

export function classifyBloodSugarReading(
  value: number,
  unit: BloodSugarUnit | null | undefined,
  context: BloodSugarContext | null | undefined,
): VitalClassification & { mgDl: number } {
  const mgDl = bloodSugarMgDl(value, unit);
  const fasting = context === 'fasting';

  if (mgDl < 70) {
    return { bucket: 'low', label: 'Low', tone: 'blue', mgDl };
  }

  if (fasting) {
    if (mgDl < 100) return { bucket: 'normal', label: 'Normal', tone: 'green', mgDl };
    if (mgDl < 126) return { bucket: 'elevated', label: 'Elevated', tone: 'amber', mgDl };
    return { bucket: 'high', label: 'High', tone: 'red', mgDl };
  }

  if (mgDl < 140) return { bucket: 'normal', label: 'Normal', tone: 'green', mgDl };
  if (mgDl < 200) return { bucket: 'elevated', label: 'Elevated', tone: 'amber', mgDl };
  return { bucket: 'high', label: 'High', tone: 'red', mgDl };
}

export function getVitalDisplayClassification(vital: Vital): VitalClassification | null {
  if (vital.vitalType === 'blood_pressure') {
    const systolic = vital.systolic;
    const diastolic = vital.diastolic;
    if (systolic == null || diastolic == null) {
      return null;
    }

    const classification = classifyBloodPressureReading(systolic, diastolic);
    if (classification.bucket !== 'crisis' && isExpectedVitalReading(vital.notes)) {
      return { bucket: 'expected', label: 'Within expected range', tone: 'green' };
    }

    return classification;
  }

  if (vital.vitalType === 'blood_sugar') {
    const value = vital.bloodSugarValue;
    if (value == null) {
      return null;
    }

    if (isExpectedVitalReading(vital.notes)) {
      return { bucket: 'expected', label: 'Within expected range', tone: 'green' };
    }

    const { mgDl: _mgDl, ...classification } = classifyBloodSugarReading(value, vital.bloodSugarUnit, vital.bloodSugarContext);
    return classification;
  }

  return vital.classification;
}

export function getVitalTypeLabel(type: VitalType) {
  return vitalTypeOptions.find((option) => option.value === type)?.label ?? 'Vital';
}

export function formatVitalDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toDateTimeLocalValue(value?: string | null) {
  if (!value) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${String(
      now.getHours(),
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function getVitalErrorMessage(error: unknown, fallback: string) {
  if (typeof error === 'object' && error && 'data' in error) {
    const response = error as { data?: { message?: string | string[] } };
    const message = response.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export function buildVitalStatCards(total: number, flaggedCount: number | null, latest: Vital | null) {
  return [
    { label: 'Readings', value: String(total) },
    { label: 'Flagged', value: flaggedCount == null ? '-' : String(flaggedCount) },
    { label: 'Latest', value: latest?.displayValue ?? '—' },
    { label: 'Logged by', value: latest?.loggedByName ?? '—' },
  ];
}
