'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { todoRoutes } from '@/lib/routes';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { isTodoOverdue } from '@/lib/todos';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import type { Todo, TodoStatus } from '@/types/todos';
import { CareTaskGrid } from './care-task-grid';
import { CareTasksSkeleton } from './care-tasks-skeleton';

type HistoryTab = 'all' | 'completed' | 'cancelled' | 'missed';

const historyTabs: { value: HistoryTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Canceled' },
  { value: 'missed', label: 'Missed' },
];

function sortTasks(tasks: Todo[]) {
  return [...tasks].sort((left, right) => {
    const leftOverdue = isTodoOverdue(left) ? 0 : 1;
    const rightOverdue = isTodoOverdue(right) ? 0 : 1;
    if (leftOverdue !== rightOverdue) return leftOverdue - rightOverdue;
    if (!left.dueDate && !right.dueDate) return left.title.localeCompare(right.title);
    if (!left.dueDate) return 1;
    if (!right.dueDate) return -1;
    return left.dueDate.localeCompare(right.dueDate);
  });
}

function EmptyTaskState({ tab, canAdd }: { tab: 'upcoming' | HistoryTab; canAdd: boolean }) {
  const isUpcoming = tab === 'upcoming';
  const label = isUpcoming ? 'upcoming' : tab;

  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D7E3DA] bg-[#FBFDFC] px-6 py-10 text-center">
      <p className="text-base font-semibold text-[#1A2E22]">No {label} tasks</p>
      <p className="mt-2 max-w-md text-sm leading-6 text-[#789087]">
        {isUpcoming
          ? 'New pending tasks will appear here when they are assigned to this care profile.'
          : `Tasks marked ${label} will appear here for easy reference.`}
      </p>
      {isUpcoming && canAdd ? (
        <Link
          href={todoRoutes.create}
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-4 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/15"
        >
          <span aria-hidden className="text-lg font-medium leading-none">+</span>
          Add task
        </Link>
      ) : null}
    </div>
  );
}

export function CareTasksPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const [historyTab, setHistoryTab] = useState<HistoryTab>('all');

  const {
    data: profiles,
    isLoading: profilesLoading,
    isError: profilesError,
  } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });

  const activeProfile = profiles?.find((profile) => profile.id === activeProfileId) ?? profiles?.[0] ?? null;
  const profileId = activeProfile?.id;
  // Each control asks for the permission it needs rather than one coarse "can edit", so a
  // role that may log a task but not remove one gets exactly that.
  const { can } = useProfilePermissions(activeProfile?.id);
  const canAdd = can('todos.add');
  const canEdit = can('todos.edit');
  const canDelete = can('todos.delete');

  const {
    data: todos = [],
    isLoading,
    isFetching,
    isError,
  } = useGetTodosQuery(profileId ? { profileId } : undefined, { skip: !profileId });

  const upcomingTasks = useMemo(
    () => sortTasks(todos.filter((todo) => (todo.status === 'pending' || todo.status === 'in_progress') && !isTodoOverdue(todo))),
    [todos],
  );
  const historyTasks = useMemo(
    () => sortTasks(todos.filter((todo) => {
      const missed = isTodoOverdue(todo);
      if (historyTab === 'missed') return missed;
      if (historyTab === 'completed') return todo.status === 'completed';
      if (historyTab === 'cancelled') return todo.status === 'cancelled';
      return missed || todo.status === 'completed' || todo.status === 'cancelled';
    })),
    [historyTab, todos],
  );

  return (
    <main className="w-full pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">Care Tasks</h1>
          <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">Assign and manage tasks for the patients&apos; caregivers</p>
        </div>
        {canAdd ? (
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
        <p className="mt-7 rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">We could not load the active care profile. Please refresh and try again.</p>
      ) : profilesLoading || !profileId || ((isLoading || isFetching) && !todos.length) ? (
        <CareTasksSkeleton />
      ) : isError ? (
        <p className="mt-7 rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">We could not load tasks right now.</p>
      ) : (
        <div className="mt-7 space-y-6">
          <section className="w-full rounded-2xl border border-[#DCE8E0] bg-white p-4 sm:p-6">
            <div className="border-b border-[#E8EFEA] pb-4">
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A2E22]">Upcoming Tasks</h2>
            </div>
            <div className="mt-5">
              {upcomingTasks.length ? <CareTaskGrid todos={upcomingTasks} canEdit={canEdit} canDelete={canDelete} layout="list" /> : <EmptyTaskState tab="upcoming" canAdd={canAdd} />}
            </div>
          </section>

          <section className="w-full rounded-2xl border border-[#DCE8E0] bg-white p-4 sm:p-6">
            <div className="border-b border-[#E8EFEA]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A2E22]">Task History</h2>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2" role="tablist" aria-label="Task history">
                {historyTabs.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={historyTab === tab.value}
                    onClick={() => setHistoryTab(tab.value)}
                    className={`relative min-h-11 px-1 text-sm font-semibold transition ${historyTab === tab.value ? 'text-[#0B8738]' : 'text-[#5C6D5F] hover:text-[#0B8738]'}`}
                  >
                    {tab.label}
                    <span className={`absolute inset-x-0 bottom-0 h-0.5 rounded-full transition ${historyTab === tab.value ? 'bg-[#0B8738]' : 'bg-transparent'}`} />
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              {historyTasks.length ? <CareTaskGrid todos={historyTasks} canEdit={canEdit} canDelete={canDelete} layout="list" /> : <EmptyTaskState tab={historyTab} canAdd={canAdd} />}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
