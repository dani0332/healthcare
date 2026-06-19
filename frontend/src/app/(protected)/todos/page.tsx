'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { TodoCard } from '@/components/todos/todo-card';
import { profileRoutes, todoRoutes } from '@/lib/routes';
import { getTodoErrorMessage, TODO_PRIORITY_LABELS, TODO_STATUS_LABELS } from '@/lib/todos';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useDeleteTodoMutation, useGetOverdueTodoCountQuery, useGetTodosQuery, useUpdateTodoMutation } from '@/store/api/todosApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';
import type { TodoPriority, TodoStatus } from '@/types/todos';

const STATUS_FILTERS: Array<{ value: '' | TodoStatus; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: TODO_STATUS_LABELS.pending },
  { value: 'in_progress', label: TODO_STATUS_LABELS.in_progress },
  { value: 'completed', label: TODO_STATUS_LABELS.completed },
  { value: 'cancelled', label: TODO_STATUS_LABELS.cancelled },
];

const PRIORITY_FILTERS: Array<{ value: '' | TodoPriority; label: string }> = [
  { value: '', label: 'All priorities' },
  { value: 'low', label: TODO_PRIORITY_LABELS.low },
  { value: 'medium', label: TODO_PRIORITY_LABELS.medium },
  { value: 'high', label: TODO_PRIORITY_LABELS.high },
];

export default function TodosPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const [statusFilter, setStatusFilter] = useState<'' | TodoStatus>('');
  const [priorityFilter, setPriorityFilter] = useState<'' | TodoPriority>('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: todos, isLoading, isFetching, isError } = useGetTodosQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
          overdueOnly,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: overdueData } = useGetOverdueTodoCountQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const totalVisible = todos?.length ?? 0;
  const inProgressCount = todos?.filter((todo) => todo.status === 'in_progress').length ?? 0;
  const doneCount = todos?.filter((todo) => todo.status === 'completed').length ?? 0;
  const assignedCount = todos?.filter((todo) => Boolean(todo.assignedToName)).length ?? 0;
  const overdueCount = overdueData?.count ?? 0;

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
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              To-Dos
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              Coordinate tasks across your care circle.
            </p>
            {activeProfileName ? <p className="mt-3 text-sm font-medium text-[#4A7A5C]">Active profile: {activeProfileName}</p> : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={todoRoutes.create}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              New task
            </Link>
            <Link
              href={profileRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              View profiles
            </Link>
          </div>
        </div>
      </section>

      {!isProfilesLoading && (profiles?.length ?? 0) === 0 ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profiles required</p>
            <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
              Create a care profile first
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
              Tasks are attached to care profiles, not directly to the account. Add a profile first, then return here to coordinate follow-up safely.
            </p>
            <Link
              href={profileRoutes.create}
              className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Create care profile
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Visible tasks</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{totalVisible}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Overdue</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{overdueCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">In progress</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{inProgressCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Completed</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{doneCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Assigned</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{assignedCount}</p>
            </article>
          </section>

          {overdueCount > 0 ? (
            <section className="rounded-[1.5rem] border border-[#c45c4a]/25 bg-[#fdf4f2] px-5 py-4 text-sm text-[#7a3d32] shadow-[0_18px_40px_rgba(26,46,34,0.06)]">
              Warning: {overdueCount} overdue task{overdueCount === 1 ? '' : 's'} need review and updates.
            </section>
          ) : null}

          <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {STATUS_FILTERS.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => setStatusFilter(option.value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      statusFilter === option.value
                        ? 'bg-[#1A2E22] text-white'
                        : 'border border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
                    }`}
                  >
                    {option.value ? option.label : 'All'}
                  </button>
                ))}
              </div>
              <Link
                href={todoRoutes.create}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F2A97E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-px hover:opacity-95"
              >
                + Add task
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-status-filter">
                  Status
                </label>
                <select
                  id="todo-status-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as '' | TodoStatus)}
                  className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                >
                  {STATUS_FILTERS.map((option) => (
                    <option key={option.label} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-priority-filter">
                  Priority
                </label>
                <select
                  id="todo-priority-filter"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value as '' | TodoPriority)}
                  className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                >
                  {PRIORITY_FILTERS.map((option) => (
                    <option key={option.label} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setOverdueOnly((current) => !current)}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                    overdueOnly
                      ? 'border-[#c45c4a]/30 bg-[#fdf4f2] text-[#9b4336]'
                      : 'border-[#e6ddd3] bg-[#faf7f3] text-[#5c6d5f]'
                  }`}
                >
                  {overdueOnly ? 'Showing overdue only' : 'Show overdue only'}
                </button>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('');
                    setPriorityFilter('');
                    setOverdueOnly(false);
                  }}
                  className="w-full rounded-lg border border-[#e6ddd3] bg-white px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
                >
                  Reset filters
                </button>
              </div>
            </div>
          </section>

          {isLoading || isFetching ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              Loading tasks...
            </section>
          ) : isError ? (
            <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              We could not load tasks right now.
            </section>
          ) : todos && todos.length > 0 ? (
            <section className="mx-auto grid max-w-3xl gap-3">
              {todos.map((todo) => (
                <TodoCard
                  key={todo.id}
                  todo={todo}
                  onDelete={deleteState.isLoading ? undefined : handleDelete}
                  onStatusChange={updateState.isLoading ? undefined : handleStatusChange}
                />
              ))}
            </section>
          ) : (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">No tasks yet</p>
                <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                  Start the task list
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                  Add the first follow-up item for this profile so caregiver hand-offs and due dates stay visible in one protected place.
                </p>
                <Link
                  href={todoRoutes.create}
                  className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
                >
                  Add task
                </Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
