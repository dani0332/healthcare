'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { formatDisplayDate } from '@/lib/date';
import {
  formatTodoDueDate,
  getTodoDueLabel,
  getTodoErrorMessage,
  isTodoOverdue,
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
} from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import { useDeleteTodoMutation, useUpdateTodoMutation } from '@/store/api/todosApi';
import type { Todo, TodoPriority, TodoStatus } from '@/types/todos';

type Props = {
  todo: Todo;
};

const statusTone: Record<TodoStatus, string> = {
  pending: 'border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]',
  in_progress: 'border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]',
  completed: 'border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]',
  cancelled: 'border border-[#DCE4DE] bg-[#F5F8F6] text-[#5C6D5F]',
};

const priorityTone: Record<TodoPriority, string> = {
  low: 'border-[#B8D9C2] bg-[#F1F8F3] text-[#0B8738]',
  medium: 'border-[#E8B86D]/50 bg-[#FEF7E8] text-[#9b6a18]',
  high: 'border-[#c45c4a]/35 bg-[#fdf4f2] text-[#9b4336]',
};

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A9A8D]">{label}</p>
      <p className="mt-2 text-base font-semibold text-[#1A2E22]">{value}</p>
    </div>
  );
}

export function TodoDetailView({ todo }: Props) {
  const router = useRouter();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const [pendingComplete, setPendingComplete] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);

  const overdue = isTodoOverdue(todo);

  async function handleComplete() {
    try {
      await updateTodo({ todoId: todo.id, data: { status: 'completed' } }).unwrap();
      toast.success('Task marked as completed.');
      setPendingComplete(false);
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not complete this task.'));
    }
  }

  async function handleDelete() {
    try {
      await deleteTodo(todo.id).unwrap();
      toast.success('Task deleted.');
      router.push(todoRoutes.list);
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not delete this task.'));
    }
  }

  return (
    <div className="pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">
            {todo.title}
          </h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <Pill className={statusTone[todo.status]}>{TODO_STATUS_LABELS[todo.status]}</Pill>
            <Pill className={priorityTone[todo.priority]}>{TODO_PRIORITY_LABELS[todo.priority]} priority</Pill>
            <Pill className={overdue ? 'border-[#c45c4a]/35 bg-[#fdf4f2] text-[#9b4336]' : 'border-[#DCE8E0] bg-white text-[#5C6D5F]'}>
              {getTodoDueLabel(todo)}
            </Pill>
            {todo.profileName ? <Pill className="border-[#DCE8E0] bg-white text-[#5C6D5F]">{todo.profileName}</Pill> : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {todo.status === 'completed' ? null : (
            <button
              type="button"
              disabled={updateState.isLoading}
              onClick={() => setPendingComplete(true)}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Mark complete
            </button>
          )}
          <Link
            href={todoRoutes.edit(todo.id)}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#28A65A] bg-white px-5 text-sm font-semibold text-[#078834] transition hover:bg-[#F6FAF7]"
          >
            Edit task
          </Link>
          <Link
            href={todoRoutes.list}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
          >
            Back to tasks
          </Link>
        </div>
      </header>

      <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Due date" value={formatTodoDueDate(todo.dueDate)} />
        <Fact label="Assigned to" value={todo.assignedProfileName || todo.assignedToName || 'Unassigned'} />
        <Fact label="Medical contact" value={todo.medicalContactName || 'Not selected'} />
        <Fact label="Last updated" value={formatDisplayDate(todo.updatedAt)} />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
          <h2 className="text-lg font-bold text-[#1A2E22]">Task notes</h2>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#5C6D5F]">
            {todo.description?.trim() || 'No additional task notes recorded yet.'}
          </p>
        </article>

        <div className="space-y-6">
          <article className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
            <h2 className="text-lg font-bold text-[#1A2E22]">Follow-up</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A9A8D]">Assigned contact</dt>
                <dd className="mt-1 font-medium text-[#1A2E22]">{todo.assignedToName || 'Not assigned'}</dd>
                <dd className="mt-0.5 text-[#5C6D5F]">{todo.assignedToEmail ?? 'No email on file'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A9A8D]">Notify on completion</dt>
                <dd className="mt-1 font-medium text-[#1A2E22]">{todo.notifyOnComplete ? 'Enabled' : 'Off'}</dd>
              </div>
              {todo.completedAt ? (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A9A8D]">Completed</dt>
                  <dd className="mt-1 font-medium text-[#1A2E22]">{formatDisplayDate(todo.completedAt)}</dd>
                </div>
              ) : null}
            </dl>
          </article>

          <article className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-5 sm:px-6 sm:py-6">
            <h2 className="text-lg font-bold text-[#9b4336]">Delete this task</h2>
            <p className="mt-2 text-sm leading-6 text-[#7a3d32]">
              Removes it from the care record for everyone in this circle. This cannot be undone.
            </p>
            <button
              type="button"
              onClick={() => setPendingDelete(true)}
              disabled={deleteState.isLoading}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg border border-[#c45c4a]/35 bg-white px-5 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fff7f5] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Delete task
            </button>
          </article>
        </div>
      </section>

      {pendingComplete ? (
        <ConfirmDialog
          title="Mark this task as completed?"
          body={`"${todo.title}" will show as completed for everyone in this care circle.`}
          confirmLabel="Yes, mark completed"
          isPending={updateState.isLoading}
          onConfirm={() => void handleComplete()}
          onCancel={() => setPendingComplete(false)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Delete this care task?"
          body={`"${todo.title}" will be removed for everyone in this care circle. This cannot be undone.`}
          confirmLabel="Delete task"
          isPending={deleteState.isLoading}
          onConfirm={() => void handleDelete()}
          onCancel={() => setPendingDelete(false)}
        />
      ) : null}
    </div>
  );
}
