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

export function getTodoErrorMessage(error: unknown, fallback = 'Something went wrong with this task request.') {
  if (error instanceof ApiError) {
    return error.message;
  }

  return readRequestError(error, fallback);
}
