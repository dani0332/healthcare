'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { careFeedRoutes, documentRoutes, profileRoutes, todoRoutes } from '@/lib/routes';
import { formatTodoDueDate, getDaysUntilDue, getTodoErrorMessage, isTodoOverdue, TODO_PRIORITY_LABELS, TODO_STATUS_LABELS } from '@/lib/todos';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useDeleteTodoMutation, useGetTodosQuery, useUpdateTodoMutation } from '@/store/api/todosApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import type { Todo, TodoStatus } from '@/types/todos';

type TaskFilter = 'all' | 'pending' | 'completed';
type TodoFilter = 'all' | Exclude<TodoStatus, 'cancelled'>;
type CategoryFilter = 'all' | 'caregiver' | 'medical';

type CareTask = {
  id: string;
  title: string;
  description: string;
  time: string;
  assignee: string;
  avatarClass: string;
  icon: 'heart' | 'pill' | 'meal' | 'walk' | 'drop';
  status: Exclude<TodoStatus, 'cancelled'>;
};

const taskFilters: Array<{ value: TaskFilter; label: string }> = [
  { value: 'all', label: 'All Tasks' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
];

const categoryOptions: ThemedSelectOption<CategoryFilter>[] = [
  { value: 'all', label: 'All Categories' },
  { value: 'caregiver', label: 'Caregiver Tasks' },
  { value: 'medical', label: 'Medical Tasks' },
];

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

const avatarClasses = ['bg-[#1f2f4f]', 'bg-[#e7ddd3]', 'bg-[#f0c88c]', 'bg-[#7a4b2b]', 'bg-[#376855]'];

function getTaskIcon(todo: Todo): CareTask['icon'] {
  const text = `${todo.title} ${todo.description ?? ''}`.toLowerCase();

  if (text.includes('blood pressure') || text.includes('heart')) return 'heart';
  if (text.includes('medication') || text.includes('medicine') || text.includes('pill')) return 'pill';
  if (text.includes('breakfast') || text.includes('meal') || text.includes('food')) return 'meal';
  if (text.includes('walk')) return 'walk';
  if (text.includes('blood') || text.includes('sugar')) return 'drop';

  return 'heart';
}

function mapTodoToCareTask(todo: Todo, index: number): CareTask | null {
  if (todo.status === 'cancelled') return null;

  return {
    id: todo.id,
    title: todo.title,
    description: todo.description ?? '',
    time: todo.dueDate ? formatTodoDueDate(todo.dueDate) : 'No due date',
    assignee: todo.assignedProfileName || todo.assignedToName || todo.profileName || 'Unassigned',
    avatarClass: avatarClasses[index % avatarClasses.length],
    icon: getTaskIcon(todo),
    status: todo.status,
  };
}

function TaskIcon({ type }: { type: CareTask['icon'] }) {
  const common = 'h-7 w-7';

  if (type === 'heart') {
    return (
      <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path d="M3.5 12.3c-1.9-4.2 3-7.9 6.2-4.6L12 10l2.3-2.3c3.2-3.3 8.1.4 6.2 4.6C18.9 16 12 20.2 12 20.2S5.1 16 3.5 12.3Z" strokeLinejoin="round" />
        <path d="M6.5 13h3l1.2-3.2 2.4 6.4 1.4-3.2h3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (type === 'pill') {
    return (
      <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
        <path d="M10.2 20.1a5 5 0 0 1-7.1-7.1l7.8-7.8a5 5 0 0 1 7.1 7.1l-7.8 7.8Z" />
        <path d="m8.8 7.3 7.9 7.9" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'meal') {
    return (
      <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
        <path d="M7 3v8M4 3v8M10 3v8M4 11h6M7 11v10" strokeLinecap="round" />
        <path d="M16 3c2.2 1.9 3.5 4.4 3.5 7.2V21M15 13h5" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'walk') {
    return (
      <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
        <circle cx="13" cy="4.5" r="2" />
        <path d="m12 7-2.5 4.2 3 2.8-1.8 6M13 14l4 2.5M10 11l-4 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.8 6-11 6-11Z" />
    </svg>
  );
}

function Avatar({ name, className }: { name: string; className: string }) {
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2);

  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-white ring-1 ring-white ${className}`}>
      {initials}
    </span>
  );
}

function lockedStatusSelectClass(status: CareTask['status']) {
  if (status === 'completed') {
    return 'min-h-[38px] min-w-[128px] justify-center rounded-md border-transparent bg-[#EEF8F1] px-4 py-2 text-sm font-medium leading-none text-[#0E8A3B] shadow-none hover:bg-[#EEF8F1] [&>span:first-child]:whitespace-nowrap [&>span:last-child]:shrink-0';
  }

  if (status === 'in_progress') {
    return 'min-h-[38px] min-w-[128px] justify-center rounded-md border-transparent bg-[#EAF2FF] px-4 py-2 text-sm font-medium leading-none text-[#2563EB] shadow-none hover:bg-[#EAF2FF] [&>span:first-child]:whitespace-nowrap [&>span:last-child]:shrink-0';
  }

  return 'min-h-[38px] min-w-[128px] justify-center rounded-md border-transparent bg-[#FFF0E3] px-4 py-2 text-sm font-medium leading-none text-[#FF7A00] shadow-none hover:bg-[#FFF0E3] [&>span:first-child]:whitespace-nowrap [&>span:last-child]:shrink-0';
}

function TaskRow({
  task,
  onDelete,
  onStatusChange,
  deleting,
  updating,
}: {
  task: CareTask;
  onDelete: (taskId: string) => void;
  onStatusChange: (taskId: string, status: TodoStatus) => void;
  deleting: boolean;
  updating: boolean;
}) {
  return (
    <div className="grid min-h-[94px] grid-cols-[22px_48px_minmax(210px,1fr)_220px_140px_28px] items-center gap-4 overflow-visible rounded-lg border border-[#EEF2EF] bg-white px-4 transition hover:border-[#DCE8E0] hover:bg-[#FCFEFD]">
      <label className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center">
        <input
          type="checkbox"
          aria-label={`Select ${task.title}`}
          className="peer sr-only"
        />
        <span className="block h-[18px] w-[18px] rounded-[4px] border border-[#A8B6AD] bg-white transition peer-checked:border-[#16803B] peer-checked:bg-[#16803B] peer-focus-visible:ring-2 peer-focus-visible:ring-[#16803B]/20" />
        <svg
          className="pointer-events-none absolute h-3 w-3 text-white opacity-0 transition peer-checked:opacity-100"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden
        >
          <path d="M2.5 6.2 5 8.6l4.7-5.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </label>
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#EEF8F1] text-[#16803B]">
        <TaskIcon type={task.icon} />
      </span>
      <div className="min-w-0">
        <Link href={todoRoutes.detail(task.id)} className="block truncate text-sm font-bold text-[#1A2E22] hover:underline">
          {task.title}
        </Link>
        {task.description ? <p className="mt-1 truncate text-sm text-[#8A9590]">{task.description}</p> : null}
        <p className="mt-1 flex items-center gap-1.5 text-sm text-[#8A9590]">
          <span aria-hidden className="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border border-current" />
          {task.time}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Avatar name={task.assignee} className={task.avatarClass} />
        <span className="text-base font-semibold text-[#1A2E22]">{task.assignee}</span>
      </div>
      <ThemedSelect
        ariaLabel={`Status for ${task.title}`}
        value={task.status}
        options={todoStatusOptions}
        disabled={updating}
        onChange={(status) => onStatusChange(task.id, status)}
        className={lockedStatusSelectClass(task.status)}
        menuWidth={180}
      />
      <TableActionsMenu
        label={`Actions for ${task.title}`}
        items={[
          { label: 'Edit', href: todoRoutes.edit(task.id) },
          { label: 'Delete', onSelect: () => onDelete(task.id), disabled: deleting, destructive: true },
        ]}
      />
    </div>
  );
}

function TaskPanel({
  title,
  tasks,
  showTabs,
  filter,
  setFilter,
  category,
  setCategory,
  isLoading,
  isError,
  emptyMessage,
  onDelete,
  onStatusChange,
  deleting,
  updating,
}: {
  title: string;
  tasks: CareTask[];
  showTabs?: boolean;
  filter: TaskFilter;
  setFilter: (filter: TaskFilter) => void;
  category: CategoryFilter;
  setCategory: (category: CategoryFilter) => void;
  isLoading?: boolean;
  isError?: boolean;
  emptyMessage: string;
  onDelete: (taskId: string) => void;
  onStatusChange: (taskId: string, status: TodoStatus) => void;
  deleting: boolean;
  updating: boolean;
}) {
  return (
    <section className="rounded-xl border border-[#DCE8E0] bg-white p-6">
      {showTabs ? (
        <div className="flex items-center justify-between border-b border-[#EEF2EF] pb-3">
          <div className="flex items-center gap-10">
            {taskFilters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                className={`relative pb-3 text-sm font-semibold transition ${
                  filter === item.value ? 'text-[#16803B]' : 'text-[#1A2E22] hover:text-[#16803B]'
                }`}
              >
                {item.label}
                {filter === item.value ? <span className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-[#16803B]" /> : null}
              </button>
            ))}
          </div>
          <ThemedSelect
            ariaLabel="Filter task categories"
            value={category}
            options={categoryOptions}
            onChange={setCategory}
            menuWidth={180}
            className="min-h-[34px] min-w-[128px] rounded-lg border-[#E5E7EB] bg-white px-3 py-1 text-xs font-medium text-[#1A2E22] shadow-none hover:bg-[#F8FAFC]"
          />
        </div>
      ) : null}
      <h2 className={showTabs ? 'mt-6 text-2xl font-bold text-[#1A2E22]' : 'text-2xl font-bold text-[#1A2E22]'}>
        {title}
      </h2>
      <div className="mt-5 space-y-2">
        {isError ? (
          <div className="rounded-lg border border-[#F0D5CF] bg-[#FFF7F5] px-4 py-6 text-sm font-medium text-[#9B4336]">
            We could not load tasks right now.
          </div>
        ) : isLoading ? (
          <div className="rounded-lg border border-[#EEF2EF] bg-white px-4 py-6 text-sm font-medium text-[#748A80]">
            Loading tasks...
          </div>
        ) : tasks.length ? (
          tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onDelete={onDelete}
              onStatusChange={onStatusChange}
              deleting={deleting}
              updating={updating}
            />
          ))
        ) : (
          <div className="rounded-lg border border-[#EEF2EF] bg-white px-4 py-6 text-sm font-medium text-[#748A80]">
            {emptyMessage}
          </div>
        )}
      </div>
      {!showTabs ? (
        <div className="mt-6 flex justify-center">
          <button type="button" className="h-12 min-w-[220px] rounded-lg border border-[#28A65A] bg-white px-8 text-sm font-bold text-[#16803B] transition hover:bg-[#F6FAF7]">
            View All Tasks
          </button>
        </div>
      ) : null}
    </section>
  );
}

function PatientProfileCard() {
  return (
    <aside className="rounded-xl border border-[#DCE8E0] bg-white p-6">
      <h2 className="text-lg font-bold text-[#1A2E22]">Patient Profile</h2>
      <div className="mt-7 flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[#D9E9E0] text-lg font-bold text-[#16803B]">
          A
        </div>
        <div>
          <p className="text-lg font-bold text-[#1A2E22]">Alex</p>
          <p className="mt-1 text-sm text-[#1A2E22]">Male, 68 years</p>
          <p className="mt-1 text-sm text-[#1A2E22]">Patient ID: PT-1024</p>
        </div>
      </div>
      <Link href={profileRoutes.list} className="mt-7 flex h-12 items-center justify-center rounded-lg border border-[#28A65A] bg-white text-sm font-bold text-[#16803B] transition hover:bg-[#F6FAF7]">
        View Full Profile
      </Link>
      <h3 className="mt-8 text-lg font-bold text-[#1A2E22]">Quick Action</h3>
      <div className="mt-6 space-y-5">
        <Link href={todoRoutes.create} className="flex items-center gap-3 text-sm font-medium text-[#1A2E22] hover:text-[#16803B]">
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[#28A65A] text-[#16803B]">+</span>
          Add Task
        </Link>
        <Link href={todoRoutes.create} className="flex items-center gap-3 text-sm font-medium text-[#1A2E22] hover:text-[#16803B]">
          <span className="flex h-6 w-6 items-center justify-center text-[#1A2E22]" aria-hidden>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M7 7h10M7 12h10M7 17h6" strokeLinecap="round" />
              <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13Z" />
            </svg>
          </span>
          Assign Task
        </Link>
        <Link href={documentRoutes.list} className="flex items-center gap-3 text-sm font-medium text-[#1A2E22] hover:text-[#16803B]">
          <span className="flex h-6 w-6 items-center justify-center text-[#1A2E22]" aria-hidden>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M7 20h10a2 2 0 0 0 2-2V9l-5-5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z" />
              <path d="M14 4v5h5M12 16V10M9.5 12.5 12 10l2.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Upload Documents
        </Link>
        <Link href={careFeedRoutes.list} className="flex items-center gap-3 text-sm font-medium text-[#1A2E22] hover:text-[#16803B]">
          <span className="flex h-6 w-6 items-center justify-center text-[#1A2E22]" aria-hidden>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6A2.5 2.5 0 0 1 16.5 15H10l-4 4v-4.2A2.5 2.5 0 0 1 5 12.5v-6Z" />
            </svg>
          </span>
          Send Message
        </Link>
      </div>
    </aside>
  );
}

function statusSelectClass(overdue: boolean) {
  return overdue
    ? 'border-[#c45c4a]/45 bg-[#fdf4f2] text-[#9b4336] hover:bg-[#fdf4f2]'
    : 'border-[#3B6B4E]/35 bg-white text-[#315C42] hover:bg-[#F6FAF7]';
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
    <section className="w-full pb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
      <h2 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">To-Dos</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">Coordinate tasks across your care circle.</p>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {legacyFilters.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              className={`rounded-full border px-5 py-2 text-sm font-semibold transition ${
                filter === option.value
                  ? 'border-[#3B6B4E] bg-[#3B6B4E] text-white shadow-sm'
                  : 'border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <Link href={todoRoutes.create} className="rounded-2xl bg-[#3B6B4E] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#315C42]">
          + Add task
        </Link>
      </div>

      <section className="mt-7 min-h-[265px] rounded-2xl border border-[#E8E0D8] bg-white p-8 shadow-sm">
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
              <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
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
              <tbody className="divide-y divide-[#E8E0D8]">
                {visibleTodos.map((todo) => {
                  const overdue = isTodoOverdue(todo);

                  return (
                    <tr key={todo.id} className={`align-top ${overdue ? 'bg-[#fdf4f2]/70 hover:bg-[#fdf4f2]' : 'hover:bg-[#FDF8F4]'}`}>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={todoRoutes.detail(todo.id)} className={`font-semibold hover:underline ${overdue ? 'text-[#9b4336]' : 'text-[#1A2E22]'}`}>
                            {todo.title}
                          </Link>
                          {overdue ? (
                            <span className="rounded-full bg-[#c45c4a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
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
            <Link href={todoRoutes.create} className="mt-6 rounded-2xl bg-[#3B6B4E] px-7 py-3 text-sm font-semibold text-white hover:bg-[#315C42]">
              Add first task
            </Link>
          </div>
        )}
      </section>

      <p className="mt-9 text-center">
        <Link href="/dashboard" className="text-sm font-medium text-[#315C42] hover:underline">
          Back to dashboard
        </Link>
      </p>
    </section>
  );
}

export function CareTasksPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [category, setCategory] = useState<CategoryFilter>('all');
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

  const careTasks = todos
    .map((todo, index) => mapTodoToCareTask(todo, index))
    .filter((task): task is CareTask => task !== null);
  const visibleTasks = careTasks.filter((task) => filter === 'all' || task.status === filter);
  const upcomingTasks = visibleTasks.filter((task) => task.status !== 'completed');
  const completedTasks = visibleTasks.filter((task) => task.status === 'completed');
  const loadingTasks = profilesLoading || isLoading || isFetching || (!profilesError && !profileId);
  const taskError = profilesError || isError;

  async function handleDelete(taskId: string) {
    if (!window.confirm('Delete this task?')) return;

    try {
      await deleteTodo(taskId).unwrap();
      toast.success('Task deleted.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not delete this task.'));
    }
  }

  async function handleStatusChange(taskId: string, status: TodoStatus) {
    try {
      await updateTodo({ todoId: taskId, data: { status } }).unwrap();
      toast.success('Task updated.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not update this task.'));
    }
  }

  return (
    <main className="w-full pb-10">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_268px]">
        <div className="min-w-0">
          <header>
            <h1 className="text-[34px] font-bold leading-tight tracking-[-0.02em] text-[#1A2E22]">Care Tasks</h1>
            <p className="mt-2 text-lg text-[#748A80]">Assign and manage tasks for the patients's caregivers.</p>
          </header>

          <div className="mt-7 space-y-6">
            <TaskPanel
              title="Upcoming Tasks"
              tasks={upcomingTasks}
              showTabs
              filter={filter}
              setFilter={setFilter}
              category={category}
              setCategory={setCategory}
              isLoading={loadingTasks}
              isError={taskError}
              emptyMessage="No upcoming tasks found."
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              deleting={deleteState.isLoading}
              updating={updateState.isLoading}
            />
            <TaskPanel
              title="Completed  Tasks"
              tasks={completedTasks}
              filter={filter}
              setFilter={setFilter}
              category={category}
              setCategory={setCategory}
              isLoading={loadingTasks}
              isError={taskError}
              emptyMessage="No completed tasks found."
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              deleting={deleteState.isLoading}
              updating={updateState.isLoading}
            />
          </div>
        </div>
        <div className="xl:pt-[88px]">
          <PatientProfileCard />
        </div>
      </div>
      <div className="mt-16 border-t border-[#E8E0D8] pt-12">
        <ExistingTodosWorkSection />
      </div>
    </main>
  );
}
