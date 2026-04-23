export type TodoPriority = 'low' | 'medium' | 'high'
export type TodoStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'

export type TodoRow = {
  id: string
  owner_id: string
  profile_id: string
  title: string
  description: string | null
  priority: TodoPriority
  status: TodoStatus
  assigned_to_email: string | null
  assigned_to_name: string | null
  assigned_by_name: string | null
  due_date: string | null
  completed_at: string | null
  notify_on_complete: boolean
  created_at: string
  updated_at: string
}

export const PRIORITY_LABELS: Record<TodoPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

export const PRIORITY_COLORS: Record<TodoPriority, { bg: string; text: string; border: string }> = {
  low: { bg: '#EBF4EE', text: '#2d5c3d', border: '#7BAE8A' },
  medium: { bg: '#FEF7E8', text: '#9b6a18', border: '#E8B86D' },
  high: { bg: '#fdf4f2', text: '#9b4336', border: '#c45c4a' },
}

export const STATUS_LABELS: Record<TodoStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const STATUS_COLORS: Record<TodoStatus, { bg: string; text: string }> = {
  pending: { bg: '#F3EEE8', text: '#5C6D5F' },
  in_progress: { bg: '#EBF4EE', text: '#2d5c3d' },
  completed: { bg: '#F0EEF8', text: '#4a3d7a' },
  cancelled: { bg: '#F3EEE8', text: '#8A9A8D' },
}

export function isOverdue(todo: TodoRow): boolean {
  if (todo.status === 'completed' || todo.status === 'cancelled') return false
  if (!todo.due_date) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(todo.due_date + 'T00:00:00')
  return due < today
}

export function daysUntilDue(todo: TodoRow): number | null {
  if (!todo.due_date) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(todo.due_date + 'T00:00:00')
  return Math.floor((due.getTime() - today.getTime()) / 86400000)
}
