'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { todoRoutes } from '@/lib/routes';
import { getDaysUntilDue, isTodoOverdue } from '@/lib/todos';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import type { TodoStatus } from '@/types/todos';
import { CareTaskGrid } from './care-task-grid';
import { CareTasksSkeleton } from './care-tasks-skeleton';

type TaskFilter = 'all' | TodoStatus;

const filters: { value: TaskFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function StatTile({ label, value, tone }: { label: string; value: number; tone: 'green' | 'amber' | 'red' | 'slate' }) {
  const toneClass = {
    green: 'text-[#0B8738]',
    amber: 'text-[#9b6a18]',
    red: 'text-[#9b4336]',
    slate: 'text-[#1A2E22]',
  }[tone];

  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A9A8D]">{label}</p>
      <p className={`mt-2 text-[26px] font-bold leading-none ${toneClass}`}>{value}</p>
    </div>
  );
}

export function CareTasksPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);

  const [filter, setFilter] = useState<TaskFilter>('all');

  const {
    data: profiles,
    isLoading: profilesLoading,
    isError: profilesError,
  } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });

  const activeProfile = profiles?.find((profile) => profile.id === activeProfileId) ?? profiles?.[0] ?? null;
  const profileId = activeProfile?.id;
  const canEdit = activeProfile?.canEdit ?? true;

  const {
    data: todos = [],
    isLoading,
    isFetching,
    isError,
  } = useGetTodosQuery(profileId ? { profileId } : undefined, { skip: !profileId });

  const counts = useMemo(() => {
    const open = todos.filter((todo) => todo.status === 'pending' || todo.status === 'in_progress');
    return {
      open: open.length,
      dueToday: open.filter((todo) => getDaysUntilDue(todo) === 0).length,
      overdue: todos.filter((todo) => isTodoOverdue(todo)).length,
      completed: todos.filter((todo) => todo.status === 'completed').length,
    };
  }, [todos]);

  // Overdue first, then by due date, with undated tasks last. A list in creation order
  // buries the thing that is already late.
  const visibleTodos = useMemo(() => {
    const matching = todos.filter((todo) => filter === 'all' || todo.status === filter);
    return [...matching].sort((left, right) => {
      const leftOverdue = isTodoOverdue(left) ? 0 : 1;
      const rightOverdue = isTodoOverdue(right) ? 0 : 1;
      if (leftOverdue !== rightOverdue) return leftOverdue - rightOverdue;
      if (!left.dueDate && !right.dueDate) return left.title.localeCompare(right.title);
      if (!left.dueDate) return 1;
      if (!right.dueDate) return -1;
      return left.dueDate.localeCompare(right.dueDate);
    });
  }, [filter, todos]);

  return (
    <main className="w-full pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">
            Care Tasks
          </h1>
          <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
            Coordinate what needs doing across your care circle
          </p>
        </div>
        {canEdit ? (
          <Link
            href={todoRoutes.create}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/15"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add task
          </Link>
        ) : null}
      </header>

      {profilesError ? (
        <p className="mt-7 rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
          We could not load the active care profile. Please refresh and try again.
        </p>
      ) : profilesLoading || !profileId || ((isLoading || isFetching) && !todos.length) ? (
        <CareTasksSkeleton />
      ) : isError ? (
        <p className="mt-7 rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
          We could not load tasks right now.
        </p>
      ) : (
        <>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Open" value={counts.open} tone="slate" />
            <StatTile label="Due today" value={counts.dueToday} tone="amber" />
            <StatTile label="Overdue" value={counts.overdue} tone="red" />
            <StatTile label="Completed" value={counts.completed} tone="green" />
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {filters.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                  filter === option.value
                    ? 'border-[#0B8738] bg-[#0B8738] text-white'
                    : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {visibleTodos.length ? (
              <CareTaskGrid todos={visibleTodos} canEdit={canEdit} />
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-[#DCE8E0] bg-white px-6 py-10 text-center">
                <p className="text-base font-semibold text-[#1A2E22]">
                  {filter === 'all'
                    ? 'No tasks yet'
                    : `No ${filters.find((option) => option.value === filter)?.label.toLowerCase()} tasks`}
                </p>
                <p className="mt-2 max-w-sm text-sm leading-6 text-[#789087]">
                  {filter === 'all'
                    ? 'Add a task so everyone in the circle can see what needs doing and who has it.'
                    : 'Try another filter to see the rest of this profile’s tasks.'}
                </p>
                {filter === 'all' && canEdit ? (
                  <Link
                    href={todoRoutes.create}
                    className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
                  >
                    <span aria-hidden className="text-lg font-medium leading-none">
                      +
                    </span>
                    Add first task
                  </Link>
                ) : null}
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}
