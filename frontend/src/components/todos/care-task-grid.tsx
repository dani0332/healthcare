'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { todoRoutes } from '@/lib/routes';
import {
  formatTodoDueDate,
  getDaysUntilDue,
  getTodoErrorMessage,
  isTodoOverdue,
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
} from '@/lib/todos';
import { useDeleteTodoMutation, useUpdateTodoMutation } from '@/store/api/todosApi';
import type { Todo, TodoPriority, TodoStatus } from '@/types/todos';

/**
 * The task list, wherever tasks are listed.
 *
 * Care Tasks and the Appointments page both showed tasks, in two different layouts built on
 * two different sets of tokens — the second being an older table. One component now serves
 * both, so a change to how a task reads happens once.
 *
 * It owns its own mutations rather than taking callbacks: status, complete, and delete are
 * the same three writes on every surface, and threading them through each caller only
 * created places for one of them to be forgotten.
 */

const statusOptions: ThemedSelectOption<TodoStatus>[] = [
  { value: 'in_progress', label: TODO_STATUS_LABELS.in_progress },
  { value: 'completed', label: TODO_STATUS_LABELS.completed },
  { value: 'cancelled', label: TODO_STATUS_LABELS.cancelled },
];

const priorityAccent: Record<TodoPriority, string> = {
  high: 'bg-[#C0392B]',
  medium: 'bg-[#E8A33D]',
  low: 'bg-[#0B8738]',
};

function statusSelectClass(status: TodoStatus) {
  if (status === 'in_progress') return 'rounded-lg border-[#B8D9C2] bg-[#EBF4EE] text-[#2d6a4f] shadow-none hover:bg-[#F1F8F3]';
  if (status === 'completed') return 'rounded-lg border-[#B8D9C2] bg-[#F1F8F3] text-[#315C42] shadow-none hover:bg-[#EBF4EE]';
  if (status === 'cancelled') return 'rounded-lg border-[#DCE4DE] bg-[#F3F6F4] text-[#6F8178] shadow-none hover:bg-[#EEF3EF]';
  return 'rounded-lg border-[#D8E5DC] bg-white text-[#5C6D5F] shadow-none hover:bg-[#F6FAF7]';
}

function CalendarIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" strokeLinecap="round" />
    </svg>
  );
}

function UserIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c1.2-4 4-6 7-6s5.8 2 7 6" strokeLinecap="round" />
    </svg>
  );
}

function StethoscopeIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <path d="M6 3v5a4 4 0 0 0 8 0V3" strokeLinecap="round" />
      <path d="M10 12v2a5 5 0 0 0 5 5 4 4 0 0 0 4-4v-3" strokeLinecap="round" />
      <circle cx="19" cy="9" r="2" />
    </svg>
  );
}

/** The due date, and how late it is if it is late. */
export function TaskDueDate({ todo }: { todo: Todo }) {
  if (!todo.dueDate) return <span className="text-[#8A9A8D]">No due date</span>;

  if (['completed', 'cancelled', 'done'].includes(todo.status)) {
    return <span className="font-medium text-[#1A2E22]">{formatTodoDueDate(todo.dueDate)}</span>;
  }

  if (!isTodoOverdue(todo)) {
    const days = getDaysUntilDue(todo);
    return (
      <span className="font-medium text-[#1A2E22]">
        {formatTodoDueDate(todo.dueDate)}
        {days === 0 ? <span className="ml-2 text-[#8b4a24]">Due today</span> : null}
        {days !== null && days > 0 && days <= 3 ? <span className="ml-2 text-[#9b6a18]">In {days} days</span> : null}
      </span>
    );
  }

  const overdueDays = Math.abs(getDaysUntilDue(todo) ?? 0);
  return (
    <span className="font-semibold text-[#9b4336]">
      {formatTodoDueDate(todo.dueDate)}
      <span className="ml-2 font-medium">
        Overdue {overdueDays} day{overdueDays === 1 ? '' : 's'}
      </span>
    </span>
  );
}

function taskIconFor(_todo: Todo) {
  return { src: '/images/dashboard/careTaskIcon.svg', className: '' };
}

function initials(name: string | null | undefined) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function TaskListRow({
  todo,
  canEdit,
  canDelete,
  isSaving,
  onStatusChange,
  onComplete,
  onDelete,
}: {
  todo: Todo;
  canEdit: boolean;
  canDelete: boolean;
  isSaving: boolean;
  onStatusChange: (todoId: string, status: TodoStatus) => void;
  onComplete: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
}) {
  const overdue = isTodoOverdue(todo);
  const assignee = todo.assignedProfileName || todo.assignedToName;
  const icon = taskIconFor(todo);

  return (
    <article className={`rounded-xl border bg-white px-4 py-4 sm:px-5 ${overdue ? 'border-[#E8B8AF]' : 'border-[#E5ECE7]'}`}>
      <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_minmax(150px,0.42fr)_auto] md:items-center md:gap-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#EEF8F1] p-2 text-[#078834]">
            <img src={icon.src} alt="" className={`h-8 w-8 object-contain ${icon.className}`} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={todoRoutes.detail(todo.id)}
                className={`text-sm font-bold hover:underline sm:text-[15px] ${overdue ? 'text-[#9b4336]' : 'text-[#1A2E22]'}`}
              >
                {todo.title}
              </Link>
              {overdue ? <span className="rounded-md bg-[#FFF0F2] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#A9293D]">Past due</span> : null}
            </div>
            {todo.description ? <p className="mt-1 line-clamp-1 text-xs text-[#789087] sm:text-sm">{todo.description}</p> : null}
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#789087]">
              <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
              <TaskDueDate todo={todo} />
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm text-[#1A2E22] md:min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F2EB] text-xs font-bold text-[#2D6A4F]">
            {initials(assignee)}
          </span>
          <span className="min-w-0 truncate">{assignee || <span className="text-[#8A9A8D]">Unassigned</span>}</span>
        </div>

        <div className="flex items-center justify-between gap-2 md:justify-end">
          {canEdit ? (
            <ThemedSelect
              ariaLabel={`Status for ${todo.title}`}
              value={todo.status}
              options={statusOptions}
              selectedLabel={TODO_STATUS_LABELS[todo.status]}
              disabled={isSaving}
              onChange={(status) => onStatusChange(todo.id, status)}
              className={statusSelectClass(todo.status)}
              menuWidth={180}
            />
          ) : (
            <span className={`inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold ${statusSelectClass(todo.status)}`}>
              {TODO_STATUS_LABELS[todo.status]}
            </span>
          )}
          <TableActionsMenu
            label={`Actions for ${todo.title}`}
            items={[
              { label: 'Open task', href: todoRoutes.detail(todo.id) },
              ...(canEdit ? [{ label: 'Edit', href: todoRoutes.edit(todo.id) }] : []),
              ...(canDelete ? [{ label: 'Delete', onSelect: () => onDelete(todo), destructive: true }] : []),
            ]}
          />
        </div>
      </div>

      {canEdit && todo.status !== 'completed' ? (
        <div className="mt-3 flex justify-end border-t border-[#EEF2EF] pt-3 md:hidden">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onComplete(todo)}
            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#28A65A] bg-white px-3 text-xs font-semibold text-[#078834] transition hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Mark complete
          </button>
        </div>
      ) : null}
    </article>
  );
}

function TaskCard({
  todo,
  canEdit,
  canDelete,
  isSaving,
  onStatusChange,
  onComplete,
  onDelete,
}: {
  todo: Todo;
  canEdit: boolean;
  canDelete: boolean;
  isSaving: boolean;
  onStatusChange: (todoId: string, status: TodoStatus) => void;
  onComplete: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
}) {
  const overdue = isTodoOverdue(todo);
  const closed = todo.status === 'completed' || todo.status === 'cancelled';

  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-white px-4 py-5 sm:px-6 sm:py-6 ${overdue ? 'border-[#E8B8AF]' : 'border-[#DCE8E0]'}`}
    >
      {/* Priority reads off the left edge, so scanning a column of cards does not mean
          reading a word on each one. */}
      <span className={`absolute inset-y-0 left-0 w-1.5 ${priorityAccent[todo.priority]}`} aria-hidden />

      <div className="flex items-start justify-between gap-3 pl-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={todoRoutes.detail(todo.id)}
              className={`text-base font-bold hover:underline ${overdue ? 'text-[#9b4336]' : 'text-[#1A2E22]'} ${closed ? 'line-through decoration-[#8A9A8D]' : ''}`}
            >
              {todo.title}
            </Link>
            {overdue ? (
              <span className="rounded-md bg-[#c45c4a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                Past due
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm font-medium text-[#078834]">{TODO_PRIORITY_LABELS[todo.priority]} priority</p>
          {todo.description ? (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#5C6D5F]">{todo.description}</p>
          ) : null}
        </div>
        <TableActionsMenu
          label={`Actions for ${todo.title}`}
          items={[
            { label: 'Open task', href: todoRoutes.detail(todo.id) },
            ...(canEdit ? [{ label: 'Edit', href: todoRoutes.edit(todo.id) }] : []),
            ...(canDelete ? [{ label: 'Delete', onSelect: () => onDelete(todo), destructive: true }] : []),
          ]}
        />
      </div>

      <div className="mt-5 space-y-3 border-t border-[#DCE8E0] pl-2 pt-5 text-sm">
        <p className="flex items-center gap-3">
          <CalendarIcon className="h-4 w-4 shrink-0 text-[#5C6D5F]" />
          <TaskDueDate todo={todo} />
        </p>
        <p className="flex items-center gap-3 text-[#1A2E22]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#EEF8F1] text-[#078834]">
            <UserIcon className="h-4 w-4" />
          </span>
          {todo.assignedProfileName || todo.assignedToName || <span className="text-[#8A9A8D]">Unassigned</span>}
        </p>
        {todo.medicalContactName ? (
          <p className="flex items-center gap-3 text-[#1A2E22]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#EEF8F1] text-[#078834]">
              <StethoscopeIcon className="h-4 w-4" />
            </span>
            {todo.medicalContactName}
          </p>
        ) : null}
      </div>

      {canEdit ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE8E0] pl-2 pt-5">
          <ThemedSelect
            ariaLabel={`Status for ${todo.title}`}
            value={todo.status}
            options={statusOptions}
            selectedLabel={TODO_STATUS_LABELS[todo.status]}
            disabled={isSaving}
            onChange={(status) => onStatusChange(todo.id, status)}
            className={statusSelectClass(todo.status)}
            menuWidth={180}
          />
          {todo.status === 'completed' ? (
            <span className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#F1F8F3] px-4 text-sm font-semibold text-[#0B8738]">
              <span aria-hidden>✓</span> Completed
            </span>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onComplete(todo)}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#28A65A] bg-white px-4 text-sm font-semibold text-[#078834] transition hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Mark complete
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5 border-t border-[#DCE8E0] pl-2 pt-5">
          <span className="inline-flex min-h-10 items-center rounded-lg bg-[#F3F6F4] px-4 text-sm font-semibold text-[#5C6D5F]">
            {TODO_STATUS_LABELS[todo.status]}
          </span>
        </div>
      )}
    </article>
  );
}

export function CareTaskGrid({
  todos,
  canEdit = true,
  canDelete = true,
  layout = 'grid',
}: {
  todos: Todo[];
  canEdit?: boolean;
  canDelete?: boolean;
  layout?: 'grid' | 'list';
}) {
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();
  const [pendingComplete, setPendingComplete] = useState<Todo | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Todo | null>(null);

  const isSaving = updateState.isLoading || deleteState.isLoading;

  async function handleStatusChange(todoId: string, status: TodoStatus) {
    try {
      await updateTodo({ todoId, data: { status } }).unwrap();
      toast.success('Task updated.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not update this task.'));
    }
  }

  async function confirmComplete(todo: Todo) {
    try {
      await updateTodo({ todoId: todo.id, data: { status: 'completed' } }).unwrap();
      toast.success(`Marked "${todo.title}" as completed.`);
      setPendingComplete(null);
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not complete this task.'));
    }
  }

  async function confirmDelete(todo: Todo) {
    try {
      await deleteTodo(todo.id).unwrap();
      toast.success('Task deleted.');
      setPendingDelete(null);
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not delete this task.'));
    }
  }

  return (
    <>
      <div className={layout === 'list' ? 'space-y-2.5' : 'grid gap-4 md:grid-cols-2'}>
        {todos.map((todo) => (
          layout === 'list' ? (
            <TaskListRow
              key={todo.id}
              todo={todo}
              canEdit={canEdit}
              canDelete={canDelete}
              isSaving={isSaving}
              onStatusChange={(todoId, status) => void handleStatusChange(todoId, status)}
              onComplete={setPendingComplete}
              onDelete={setPendingDelete}
            />
          ) : (
            <TaskCard
              key={todo.id}
              todo={todo}
              canEdit={canEdit}
              canDelete={canDelete}
              isSaving={isSaving}
              onStatusChange={(todoId, status) => void handleStatusChange(todoId, status)}
              onComplete={setPendingComplete}
              onDelete={setPendingDelete}
            />
          )
        ))}
      </div>

      {pendingComplete ? (
        <ConfirmDialog
          title="Mark this task as completed?"
          body={`"${pendingComplete.title}" will show as completed for everyone in this care circle.`}
          confirmLabel="Yes, mark completed"
          isPending={updateState.isLoading}
          onConfirm={() => void confirmComplete(pendingComplete)}
          onCancel={() => setPendingComplete(null)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Delete this care task?"
          body={`"${pendingDelete.title}" will be removed for everyone in this care circle. This cannot be undone.`}
          confirmLabel="Delete task"
          isPending={deleteState.isLoading}
          onConfirm={() => void confirmDelete(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      ) : null}
    </>
  );
}
