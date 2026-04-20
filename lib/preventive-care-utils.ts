export type PreventiveCareStatus = 'overdue' | 'due-soon' | 'up-to-date' | 'unknown'

export function getPreventiveCareStatus(
  nextDueDate: string | null,
  snoozedUntil: string | null,
): PreventiveCareStatus {
  if (!nextDueDate) return 'unknown'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const snooze = snoozedUntil ? new Date(snoozedUntil) : null
  if (snooze && snooze >= today) return 'up-to-date'
  const due = new Date(nextDueDate)
  const diffDays = Math.floor((due.getTime() - today.getTime()) / 86400000)
  if (diffDays < 0) return 'overdue'
  if (diffDays <= 60) return 'due-soon'
  return 'up-to-date'
}

export function calcNextDueDate(
  lastCompletedDate: string | null,
  intervalMonths: number,
): string | null {
  if (!lastCompletedDate) return null
  const d = new Date(lastCompletedDate + 'T12:00:00')
  d.setMonth(d.getMonth() + intervalMonths)
  return d.toISOString().slice(0, 10)
}
