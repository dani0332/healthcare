'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { formatDisplayDate } from '@/lib/date';
import {
  formatTodoDueDate,
  getTodoDueClasses,
  getTodoDueLabel,
  getTodoErrorMessage,
  getTodoPriorityClasses,
  getTodoStatusClasses,
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
} from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import { useDeleteTodoMutation } from '@/store/api/todosApi';
import type { Todo } from '@/types/todos';

type Props = {
  todo: Todo;
};

export function TodoDetailView({ todo }: Props) {
  const router = useRouter();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();

  async function handleDeleteTodo() {
    if (!window.confirm('Delete this task? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteTodo(todo.id).unwrap();
      toast.success('Task deleted.');
      router.push(todoRoutes.list);
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not delete this task.'));
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Task overview</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              {todo.title}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getTodoStatusClasses(todo.status)}`}>
                {TODO_STATUS_LABELS[todo.status]}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getTodoPriorityClasses(todo.priority)}`}>
                {TODO_PRIORITY_LABELS[todo.priority]}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getTodoDueClasses(todo)}`}>{getTodoDueLabel(todo)}</span>
              {todo.profileName ? (
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {todo.profileName}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={todoRoutes.edit(todo.id)}
              className="rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Edit task
            </Link>
            <Link
              href={todoRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to tasks
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Status</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{TODO_STATUS_LABELS[todo.status]}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Priority</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{TODO_PRIORITY_LABELS[todo.priority]}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Assigned to</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{todo.assignedToName || 'Unassigned'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Medical contact</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{todo.medicalContactName || 'Not selected'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Due date</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{formatTodoDueDate(todo.dueDate)}</p>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Task notes</p>
          <div className="mt-4 rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
            <p className="text-sm leading-7 text-[#5c6d5f]">{todo.description?.trim() || 'No additional task notes recorded yet.'}</p>
          </div>
        </article>

        <div className="space-y-6">
          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Follow-up details</p>
            <div className="mt-4 grid gap-4">
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Assigned contact</p>
                <p className="mt-2 text-sm font-medium text-[#1a2e22]">{todo.assignedToName || 'Not assigned'}</p>
                <p className="mt-1 text-sm text-[#5c6d5f]">{todo.assignedToEmail ?? 'No email on file'}</p>
              </div>
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Medical contact</p>
                <p className="mt-2 text-sm font-medium text-[#1a2e22]">{todo.medicalContactName || 'Not selected'}</p>
              </div>
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Notify on completion</p>
                <p className="mt-2 text-sm font-medium text-[#1a2e22]">{todo.notifyOnComplete ? 'Enabled' : 'Off'}</p>
              </div>
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Last updated</p>
                <p className="mt-2 text-sm font-medium text-[#1a2e22]">{formatDisplayDate(todo.updatedAt)}</p>
              </div>
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#c45c4a]/20 bg-[#fdf4f2] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9b4336]">Danger zone</p>
            <p className="mt-3 text-sm leading-7 text-[#7a3d32]">
              Delete only if this task should be fully removed from the care record.
            </p>
            <button
              type="button"
              onClick={handleDeleteTodo}
              disabled={deleteState.isLoading}
              className="mt-4 rounded-full border border-[#c45c4a]/30 bg-white px-4 py-2 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fff7f5] disabled:opacity-60"
            >
              {deleteState.isLoading ? 'Deleting…' : 'Delete task'}
            </button>
          </article>
        </div>
      </section>
    </div>
  );
}
