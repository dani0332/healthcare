import type {
  BloodSugarContext,
  BloodSugarUnit,
  Vital,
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

export function getVitalToneClass(tone: VitalClassificationTone | undefined) {
  return tone ? toneClasses[tone] : toneClasses.slate;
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

export function buildVitalStatCards(vitals: Vital[]) {
  const latest = vitals[0] ?? null;
  const flagged = vitals.filter((vital) => vital.classification && vital.classification.tone !== 'green').length;

  return [
    { label: 'Readings', value: String(vitals.length) },
    { label: 'Flagged', value: String(flagged) },
    { label: 'Latest', value: latest?.displayValue ?? '—' },
    { label: 'Logged by', value: latest?.loggedByName ?? '—' },
  ];
}
