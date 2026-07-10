import { getApiErrorMessage } from './api-client';

export function moodColor(mood: string | null | undefined): string {
  const value = (mood ?? '').toLowerCase();
  if (value === 'sad') return '#89B8D4';
  if (value === 'anxious') return '#E8B86D';
  if (value === 'neutral') return '#C9C3BC';
  if (value === 'calm' || value === 'content') return '#3B6B4E';
  if (value === 'happy') return '#F2A97E';
  return '#E8E0D8';
}

export const FEELING_OPTIONS = [
  { score: 1, emoji: '\u{1F622}', label: 'Very low' },
  { score: 2, emoji: '\u{1F615}', label: 'Low' },
  { score: 3, emoji: '\u{1F610}', label: 'Okay' },
  { score: 4, emoji: '\u{1F642}', label: 'Good' },
  { score: 5, emoji: '\u{1F60A}', label: 'Great' },
] as const;

export function getFeelingOption(score: number | null | undefined) {
  return FEELING_OPTIONS.find((option) => option.score === score) ?? FEELING_OPTIONS[2];
}

export function formatLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + days);
  return formatLocalDateKey(date);
}

export function getCheckinErrorMessage(error: unknown, fallback = 'We could not save the check-in right now.') {
  return getApiErrorMessage(error, fallback);
}
