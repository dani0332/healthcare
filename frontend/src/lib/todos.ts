import { ApiError, getApiErrorMessage as readRequestError } from './api-client';
import { formatDisplayDate } from './date';
import type { Todo, TodoPriority, TodoStatus } from '@/types/todos';

export const TODO_PRIORITY_LABELS: Record<TodoPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const TODO_STATUS_LABELS: Record<TodoStatus, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function parseTodoDateOnly(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const datePart = value.split('T')[0];
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) {
    return null;
  }

  const date = new Date(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getTodoPriorityClasses(priority: TodoPriority) {
  switch (priority) {
    case 'low':
      return 'bg-[#EBF4EE] text-[#2d5c3d] border border-[#3B6B4E]/25';
    case 'medium':
      return 'bg-[#FEF7E8] text-[#9b6a18] border border-[#E8B86D]/35';
    case 'high':
      return 'bg-[#fdf4f2] text-[#9b4336] border border-[#c45c4a]/25';
    default:
      return 'bg-[#F3EEE8] text-[#5C6D5F] border border-[#E8E0D8]';
  }
}

export function getTodoStatusClasses(status: TodoStatus) {
  switch (status) {
    case 'pending':
      return 'bg-[#F3EEE8] text-[#5C6D5F] border border-[#E8E0D8]';
    case 'in_progress':
      return 'bg-[#EBF4EE] text-[#2d5c3d] border border-[#3B6B4E]/25';
    case 'completed':
      return 'bg-[#F0EEF8] text-[#4a3d7a] border border-[#d8d2ea]';
    case 'cancelled':
      return 'bg-[#f4f1ec] text-[#6d6257] border border-[#ded8d0]';
    default:
      return 'bg-[#F3EEE8] text-[#5C6D5F] border border-[#E8E0D8]';
  }
}

export function isTodoOverdue(todo: Pick<Todo, 'dueDate' | 'status'>) {
  if (['completed', 'cancelled', 'done'].includes(todo.status) || !todo.dueDate) {
    return false;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = parseTodoDateOnly(todo.dueDate);
  return due !== null && due < today;
}

export function getDaysUntilDue(todo: Pick<Todo, 'dueDate'>) {
  if (!todo.dueDate) {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = parseTodoDateOnly(todo.dueDate);

  if (!due) {
    return null;
  }

  return Math.floor((due.getTime() - today.getTime()) / 86400000);
}

export function formatTodoDueDate(value: string | null | undefined) {
  return value ? formatDisplayDate(value) : 'No due date';
}

export function getTodoDueLabel(todo: Pick<Todo, 'dueDate' | 'status'>) {
  if (!todo.dueDate) {
    return 'No due date';
  }

  if (isTodoOverdue(todo)) {
    return 'Overdue';
  }

  const days = getDaysUntilDue(todo);
  if (days === 0) {
    return 'Due today';
  }

  if (days === 1) {
    return 'Due tomorrow';
  }

  if (days !== null && days > 1 && days <= 7) {
    return `Due in ${days} days`;
  }

  return `Due ${formatTodoDueDate(todo.dueDate)}`;
}

export function getTodoDueClasses(todo: Pick<Todo, 'dueDate' | 'status'>) {
  if (!todo.dueDate) {
    return 'bg-[#fbf8f4] text-[#6e6256] border border-[#e6ddd3]';
  }

  if (isTodoOverdue(todo)) {
    return 'bg-[#fdf4f2] text-[#9b4336] border border-[#c45c4a]/25';
  }

  const days = getDaysUntilDue(todo);
  if (days === 0 || days === 1) {
    return 'bg-[#FEF7E8] text-[#9b6a18] border border-[#E8B86D]/35';
  }

  return 'bg-[#ebf4ee] text-[#315C42] border border-[#3B6B4E]/20';
}

export function getTodoErrorMessage(error: unknown, fallback = 'Something went wrong with this task request.') {
  if (error instanceof ApiError) {
    return error.message;
  }

  return readRequestError(error, fallback);
}
