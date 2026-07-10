'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatDisplayDate } from '@/lib/date';
import {
  formatTodoDueDate,
  getDaysUntilDue,
  getTodoDueClasses,
  getTodoDueLabel,
  getTodoPriorityClasses,
  getTodoStatusClasses,
  isTodoOverdue,
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
} from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import type { Todo, TodoStatus } from '@/types/todos';

type Props = {
  todo: Todo;
  onDelete?: (todoId: string) => void;
  onStatusChange?: (todoId: string, status: TodoStatus) => void;
};

const CARD_STATUSES: TodoStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];

function nextStatus(status: TodoStatus): TodoStatus {
  if (status === 'completed') return 'pending';
  if (status === 'pending') return 'in_progress';
  return 'completed';
}

function DueDateBadge({ todo }: { todo: Todo }) {
  if (!todo.dueDate) return null;

  const overdue = isTodoOverdue(todo);
  const days = getDaysUntilDue(todo);

  if (overdue) {
    const overdueDays = Math.abs(days ?? 0);
    return (
      <span className="rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-2.5 py-0.5 text-xs font-semibold text-[#9b4336]">
        Overdue {overdueDays} day{overdueDays === 1 ? '' : 's'}
      </span>
    );
  }

  if (days === 0) {
    return <span className="rounded-full border border-[#F2A97E]/50 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">Due today</span>;
  }

  if (days !== null && days <= 3) {
    return <span className="rounded-full border border-[#E8B86D]/50 bg-[#FEF7E8] px-2.5 py-0.5 text-xs font-semibold text-[#9b6a18]">Due in {days} days</span>;
  }

  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getTodoDueClasses(todo)}`}>{getTodoDueLabel(todo)}</span>;
}

export function TodoCard({ todo, onDelete, onStatusChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const overdue = isTodoOverdue(todo);

  return (
    <article className={`rounded-2xl border bg-white shadow-sm transition-all duration-200 ${overdue ? 'border-[#c45c4a]/40' : 'border-[#E8E0D8]'}`}>
      <div
        className="flex cursor-pointer items-start gap-3 p-4"
        onClick={() => setExpanded((current) => !current)}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setExpanded((current) => !current);
          }
        }}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onStatusChange?.(todo.id, nextStatus(todo.status));
          }}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs transition-colors ${
            todo.status === 'completed'
              ? 'border-[#3B6B4E] bg-[#3B6B4E] text-white'
              : todo.status === 'in_progress'
                ? 'border-[#3B6B4E] bg-[#3B6B4E] text-white'
                : 'border-[#3B6B4E]/40 bg-white text-[#315C42]'
          }`}
          aria-label={`Move task to ${TODO_STATUS_LABELS[nextStatus(todo.status)]}`}
        >
          {todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '→' : ''}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className={`text-sm font-medium ${todo.status === 'completed' ? 'line-through text-[#8A9A8D]' : 'text-[#1A2E22]'}`}>{todo.title}</p>
            <span className={`text-xs text-[#8A9A8D] transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden>
              ▼
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getTodoStatusClasses(todo.status)}`}>
              {TODO_STATUS_LABELS[todo.status]}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getTodoPriorityClasses(todo.priority)}`}>
              {TODO_PRIORITY_LABELS[todo.priority]}
            </span>
            <DueDateBadge todo={todo} />
            {todo.medicalContactName ? (
              <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                Medical: {todo.medicalContactName}
              </span>
            ) : null}
            {todo.assignedToName ? (
              <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                → {todo.assignedToName}
              </span>
            ) : null}
            {todo.profileName ? (
              <span className="rounded-full border border-[#E8E0D8] bg-white px-2.5 py-0.5 text-xs text-[#8A9A8D]">
                {todo.profileName}
              </span>
            ) : null}
            {todo.notifyOnComplete ? (
              <span className="rounded-full border border-[#d6deee] bg-[#eef2fb] px-2.5 py-1 text-xs font-semibold text-[#46628f]">
                Notify on completion
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] px-4 pb-4 pt-3">
          {todo.description ? <p className="mb-3 text-sm leading-relaxed text-[#5C6D5F]">{todo.description}</p> : null}

          <dl className="mb-3 space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-[#8A9A8D]">Due date</dt>
              <dd className="text-[#1A2E22]">{formatTodoDueDate(todo.dueDate)}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-[#8A9A8D]">Assigned</dt>
              <dd className="text-[#1A2E22]">{todo.assignedToName || 'Unassigned'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-[#8A9A8D]">Medical</dt>
              <dd className="text-[#1A2E22]">{todo.medicalContactName || 'Not selected'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 shrink-0 text-[#8A9A8D]">Updated</dt>
              <dd className="text-[#1A2E22]">{formatDisplayDate(todo.updatedAt)}</dd>
            </div>
            {todo.completedAt ? (
              <div className="flex gap-2">
                <dt className="w-28 shrink-0 text-[#8A9A8D]">Completed</dt>
                <dd className="text-[#1A2E22]">{formatDisplayDate(todo.completedAt)}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {CARD_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => onStatusChange?.(todo.id, status)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  todo.status === status
                    ? 'border-transparent bg-[#3B6B4E] text-white'
                    : 'border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                }`}
              >
                {TODO_STATUS_LABELS[status]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={todoRoutes.detail(todo.id)}
              className="rounded-full bg-[#3B6B4E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#315C42]"
            >
              Open task
            </Link>
            <Link
              href={todoRoutes.edit(todo.id)}
              className="rounded-full border border-[#3B6B4E]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#315C42] transition-colors hover:bg-[#EBF4EE]"
            >
              Edit
            </Link>
            {onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(todo.id)}
                className="rounded-full border border-[#c45c4a]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] transition-colors hover:bg-[#fdf4f2]"
              >
                Delete
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}
