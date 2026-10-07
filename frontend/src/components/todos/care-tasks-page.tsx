'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { todoRoutes } from '@/lib/routes';
import { formatTodoDueDate, getDaysUntilDue, getTodoErrorMessage, isTodoOverdue, TODO_PRIORITY_LABELS, TODO_STATUS_LABELS } from '@/lib/todos';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useDeleteTodoMutation, useGetTodosQuery, useUpdateTodoMutation } from '@/store/api/todosApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import type { TodoStatus } from '@/types/todos';

type TodoFilter = 'all' | Exclude<TodoStatus, 'cancelled'>;

const legacyFilters: Array<{ value: TodoFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

const todoStatusOptions: ThemedSelectOption<TodoStatus>[] = [
  { value: 'pending', label: TODO_STATUS_LABELS.pending },
  { value: 'in_progress', label: TODO_STATUS_LABELS.in_progress },
  { value: 'completed', label: TODO_STATUS_LABELS.completed },
  { value: 'cancelled', label: TODO_STATUS_LABELS.cancelled },
];

function statusSelectClass(overdue: boolean) {
  return overdue
    ? 'rounded-lg border-[#c45c4a]/45 bg-[#fdf4f2] text-[#9b4336] shadow-none hover:bg-[#fdf4f2]'
    : 'rounded-lg border-[#C9DED0] bg-[#F3F8F4] text-[#315C42] shadow-none hover:bg-[#EBF4EE]';
}

function TodoDueDate({ todo }: { todo: { dueDate: string | null; status: TodoStatus } }) {
  if (!todo.dueDate) {
    return <span className="text-[#8A9A8D]">No due date</span>;
  }

  if (!isTodoOverdue(todo)) {
    return <span>{formatTodoDueDate(todo.dueDate)}</span>;
  }

  const overdueDays = Math.abs(getDaysUntilDue(todo) ?? 0);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-semibold text-[#9b4336]">{formatTodoDueDate(todo.dueDate)}</span>
      <span className="w-fit rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-2.5 py-0.5 text-xs font-semibold text-[#9b4336]">
        Overdue {overdueDays} day{overdueDays === 1 ? '' : 's'}
      </span>
    </div>
  );
}

function ExistingTodosWorkSection() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const [filter, setFilter] = useState<TodoFilter>('all');
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();
  const { data: profiles, isLoading: profilesLoading, isError: profilesError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });
  const profileId = activeProfileId && profiles?.some((profile) => profile.id === activeProfileId)
    ? activeProfileId
    : profiles?.[0]?.id;
  const { data: todos = [], isLoading, isFetching, isError } = useGetTodosQuery(
    profileId ? { profileId } : undefined,
    { skip: !profileId },
  );
  const visibleTodos = todos.filter((todo) => filter === 'all' || todo.status === filter);

  async function handleStatusChange(todoId: string, status: TodoStatus) {
    try {
      await updateTodo({ todoId, data: { status } }).unwrap();
      toast.success('Task updated.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not update this task.'));
    }
  }

  async function handleDelete(todoId: string) {
    if (!window.confirm('Delete this task?')) return;
    try {
      await deleteTodo(todoId).unwrap();
      toast.success('Task deleted.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not delete this task.'));
    }
  }

  return (
    <main className="w-full space-y-6 pb-12">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
          <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">Care Tasks</h1>
          <p className="text-sm leading-7 text-[#5C6D5F]">Coordinate tasks across your care circle.</p>
        </div>
        <Link
          href={todoRoutes.create}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#108135] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          <span aria-hidden className="text-base font-medium leading-none">+</span>
          Add task
        </Link>
      </header>

      <div className="flex flex-wrap gap-2">
        {legacyFilters.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
              filter === option.value
                ? 'border-[#108135] bg-[#108135] text-white'
                : 'border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <section className="min-h-[265px] overflow-hidden rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        {profilesError ? (
          <p className="text-sm text-[#9B4336]">We could not load the active care profile. Please refresh and try again.</p>
        ) : profilesLoading || !profileId ? (
          <p className="text-sm text-[#5C6D5F]">Preparing your care profile...</p>
        ) : isLoading || isFetching ? (
          <p className="text-sm text-[#5C6D5F]">Loading tasks...</p>
        ) : isError ? (
          <p className="text-sm text-[#9B4336]">We could not load tasks right now.</p>
        ) : visibleTodos.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="border-b border-[#DCE4DE] bg-[#F3F8F4] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Profile</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Due date</th>
                  <th className="px-4 py-3">Assigned to</th>
                  <th className="px-4 py-3">Medical contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4DE]">
                {visibleTodos.map((todo) => {
                  const overdue = isTodoOverdue(todo);

                  return (
                    <tr key={todo.id} className={`align-top ${overdue ? 'bg-[#fdf4f2]/70 hover:bg-[#fdf4f2]' : 'hover:bg-[#F6FAF7]'}`}>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={todoRoutes.detail(todo.id)} className={`font-semibold hover:underline ${overdue ? 'text-[#9b4336]' : 'text-[#1A2E22]'}`}>
                            {todo.title}
                          </Link>
                          {overdue ? (
                            <span className="rounded-md bg-[#c45c4a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                              Past due
                            </span>
                          ) : null}
                        </div>
                        {todo.description ? <span className="mt-1 block max-w-[260px] truncate text-xs text-[#8A9A8D]">{todo.description}</span> : null}
                      </td>
                      <td className="px-4 py-4 text-[#5C6D5F]">{todo.profileName || '-'}</td>
                      <td className="px-4 py-4 text-[#5C6D5F]">{TODO_PRIORITY_LABELS[todo.priority]}</td>
                      <td className="px-4 py-4 text-[#5C6D5F]">
                        <TodoDueDate todo={todo} />
                      </td>
                      <td className="px-4 py-4 text-[#5C6D5F]">{todo.assignedProfileName || todo.assignedToName || 'Unassigned'}</td>
                      <td className="px-4 py-4 text-[#5C6D5F]">{todo.medicalContactName || '-'}</td>
                      <td className="px-4 py-4">
                        <ThemedSelect
                          ariaLabel={`Status for ${todo.title}`}
                          value={todo.status}
                          options={todoStatusOptions}
                          disabled={updateState.isLoading}
                          onChange={(status) => void handleStatusChange(todo.id, status)}
                          className={statusSelectClass(overdue)}
                          menuWidth={180}
                        />
                      </td>
                      <td className="px-5 py-4">
                        <TableActionsMenu
                          label={`Actions for ${todo.title}`}
                          items={[
                            { label: 'Open task', href: todoRoutes.detail(todo.id) },
                            { label: 'Edit', href: todoRoutes.edit(todo.id) },
                            { label: 'Delete', onSelect: () => handleDelete(todo.id), disabled: deleteState.isLoading, destructive: true },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex min-h-[200px] flex-col items-center justify-center text-center">
            <p className="text-base text-[#5C6D5F]">No tasks yet.</p>
            <Link href={todoRoutes.create} className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-[#108135] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]">
              <span aria-hidden className="text-base font-medium leading-none">+</span>
              Add first task
            </Link>
          </div>
        )}
      </section>

      <p className="text-center">
        <Link href="/dashboard" className="text-sm font-medium text-[#315C42] hover:underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}

export function CareTasksPage() {
  return <ExistingTodosWorkSection />;
}
