'use client';

import Link from 'next/link';
import { formatDisplayDate } from '@/lib/date';
import {
  formatTodoDueDate,
  getTodoDueClasses,
  getTodoDueLabel,
  getTodoPriorityClasses,
  getTodoStatusClasses,
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
} from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import type { Todo } from '@/types/todos';

type Props = {
  todo: Todo;
};

export function TodoCard({ todo }: Props) {
  return (
    <article className="rounded-[1.5rem] border border-[#e8e0d8] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)] transition hover:-translate-y-px">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">{todo.title}</p>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getTodoStatusClasses(todo.status)}`}>
              {TODO_STATUS_LABELS[todo.status]}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getTodoPriorityClasses(todo.priority)}`}>
              {TODO_PRIORITY_LABELS[todo.priority]}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getTodoDueClasses(todo)}`}>{getTodoDueLabel(todo)}</span>
            {todo.assignedToName ? (
              <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                → {todo.assignedToName}
              </span>
            ) : null}
            {todo.notifyOnComplete ? (
              <span className="rounded-full border border-[#d6deee] bg-[#eef2fb] px-2.5 py-1 text-xs font-semibold text-[#46628f]">
                Notify on completion
              </span>
            ) : null}
          </div>
        </div>

        <div className="rounded-[1.2rem] bg-[#fbf8f4] px-3 py-2 text-right">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Updated</p>
          <p className="mt-1 text-sm font-semibold text-[#1a2e22]">{formatDisplayDate(todo.updatedAt)}</p>
        </div>
      </div>

      {todo.description ? (
        <div className="mt-4 rounded-[1.2rem] border border-[#efe7de] bg-[#fbf8f4] p-3">
          <p className="text-sm leading-7 text-[#5c6d5f]">{todo.description}</p>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Due date</p>
          <p className="mt-2 text-sm font-medium text-[#1a2e22]">{formatTodoDueDate(todo.dueDate)}</p>
        </div>
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Assigned</p>
          <p className="mt-2 text-sm font-medium text-[#1a2e22]">{todo.assignedToName ?? 'Unassigned'}</p>
        </div>
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Profile</p>
          <p className="mt-2 text-sm font-medium text-[#1a2e22]">{todo.profileName ?? 'Current profile'}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={todoRoutes.detail(todo.id)}
          className="rounded-full bg-[#1a2e22] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Open task
        </Link>
        <Link
          href={todoRoutes.edit(todo.id)}
          className="rounded-full border border-[#e6ddd3] bg-white px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
        >
          Edit
        </Link>
      </div>
    </article>
  );
}
