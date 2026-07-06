import { getApiErrorMessage } from './api-client';
import type { PreventiveCareStatus } from '@/types/preventive-care';

export function getPreventiveCareStatus(
  nextDueDate: string | null,
  snoozedUntil: string | null,
  windowDays = 60,
): PreventiveCareStatus {
  if (isPreventiveCareSnoozed(snoozedUntil)) return 'snoozed';
  if (!nextDueDate) return 'unknown';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const due = new Date(`${nextDueDate}T12:00:00`);
  const diffDays = Math.floor((due.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= windowDays) return 'due-soon';
  return 'up-to-date';
}

export function isPreventiveCareSnoozed(snoozedUntil: string | null) {
  if (!snoozedUntil) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const snooze = new Date(`${snoozedUntil}T12:00:00`);
  return !Number.isNaN(snooze.getTime()) && snooze >= today;
}

export function calcNextDueDate(lastCompletedDate: string | null, intervalMonths: number): string | null {
  if (!lastCompletedDate) return null;
  const date = new Date(`${lastCompletedDate}T12:00:00`);
  date.setMonth(date.getMonth() + intervalMonths);
  return date.toISOString().slice(0, 10);
}

export function formatPreventiveCareInterval(months: number) {
  if (months >= 999) return 'One time';
  if (months < 12) return `Every ${months} months`;
  if (months === 12) return 'Every year';
  return `Every ${months / 12} years`;
}

export function getPreventiveCareErrorMessage(error: unknown, fallback = 'We could not update preventive care right now.') {
  return getApiErrorMessage(error, fallback);
}
