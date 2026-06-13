import { getApiErrorMessage } from './api-client';

export function moodColor(mood: string | null | undefined): string {
  const value = (mood ?? '').toLowerCase();
  if (value === 'sad') return '#89B8D4';
  if (value === 'anxious') return '#E8B86D';
  if (value === 'neutral') return '#C9C3BC';
  if (value === 'calm' || value === 'content') return '#7BAE8A';
  if (value === 'happy') return '#F2A97E';
  return '#E8E0D8';
}

export function feelingEmoji(score: number | null | undefined) {
  const map: Record<number, string> = {
    1: '😢',
    2: '😕',
    3: '😐',
    4: '🙂',
    5: '😊',
  };

  return map[score ?? 3] ?? '😐';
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
