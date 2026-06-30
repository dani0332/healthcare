import { ApiError, getApiErrorMessage as readRequestError } from './api-client';
import type { Medication } from '@/types/medications';

export const medicationFrequencyOptions = [
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Four times daily',
  'Every morning',
  'Every evening',
  'Every night',
  'Every 8 hours',
  'Every 6 hours',
  'As needed',
  'Weekly',
  'Monthly',
  'Other',
] as const;

export type MedicationRefillTone = 'none' | 'ok' | 'soon' | 'overdue';

export function formatMedicationSchedule(medication: Pick<Medication, 'dosage' | 'frequency'>) {
  return [medication.dosage, medication.frequency].filter(Boolean).join(' · ') || 'Schedule not set';
}

export function calculateDaysToRefill(refillDate: string | null) {
  if (!refillDate?.trim()) {
    return null;
  }

  const date = new Date(`${refillDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getMedicationRefillTone(daysToRefill: number | null): MedicationRefillTone {
  if (daysToRefill == null) return 'none';
  if (daysToRefill < 0) return 'overdue';
  if (daysToRefill <= 7) return 'soon';
  return 'ok';
}

export function formatRefillStatus(refillDate: string | null) {
  const daysToRefill = calculateDaysToRefill(refillDate);
  if (daysToRefill == null) {
    return 'No refill date';
  }

  if (daysToRefill < 0) {
    const overdueDays = Math.abs(daysToRefill);
    return `${overdueDays} day${overdueDays === 1 ? '' : 's'} overdue`;
  }

  if (daysToRefill === 0) {
    return 'Refill due today';
  }

  return `Refill in ${daysToRefill} day${daysToRefill === 1 ? '' : 's'}`;
}

export function getRefillToneClasses(tone: MedicationRefillTone) {
  switch (tone) {
    case 'overdue':
      return 'bg-[#fdf4f2] text-[#9b4336] border border-[#c45c4a]/20';
    case 'soon':
      return 'bg-[#fdf0e8] text-[#8b4a24] border border-[#f2a97e]/25';
    case 'ok':
      return 'bg-[#ebf4ee] text-[#4a7a5c] border border-[#7bae8a]/20';
    default:
      return 'bg-[#f1efe9] text-[#5c6d5f] border border-[#e6ddd3]';
  }
}

export function getMedicationErrorMessage(error: unknown, fallback = 'Something went wrong with this medication request.') {
  if (error instanceof ApiError) {
    return error.message;
  }

  return readRequestError(error, fallback);
}

export function stripMedicationSectionNumber(value: string | null | undefined) {
  if (!value) return '';
  return value
    .trim()
    .replace(/^\d+\s+[A-Z][A-Z\s&,/-]+(?=\s+[A-Z][a-z]|\s+[a-z])/g, '')
    .replace(/^\d+\s+/g, '')
    .replace(/\(\s*\d+(\.\d+)?\s*\)/g, '.')
    .replace(/\d+\.\d+\s+[A-Z][a-z]+.*$/g, '')
    .replace(/\s+\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
