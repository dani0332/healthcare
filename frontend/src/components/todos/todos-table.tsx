'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import {
  formatTodoDueDate,
  getDaysUntilDue,
  getTodoErrorMessage,
  isTodoOverdue,
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
} from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import { useDeleteTodoMutation, useUpdateTodoMutation } from '@/store/api/todosApi';
import type { Todo, TodoStatus } from '@/types/todos';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';

const TODO_STATUS_OPTIONS: ThemedSelectOption<TodoStatus>[] = [
  { value: 'pending', label: TODO_STATUS_LABELS.pending },
  { value: 'in_progress', label: TODO_STATUS_LABELS.in_progress },
  { value: 'completed', label: TODO_STATUS_LABELS.completed },
  { value: 'cancelled', label: TODO_STATUS_LABELS.cancelled },
];

function statusSelectClass(overdue: boolean) {
  return overdue
    ? 'border-[#c45c4a]/45 bg-[#fdf4f2] text-[#9b4336] hover:bg-[#fdf4f2]'
    : 'border-[#3B6B4E]/35 bg-white text-[#315C42] hover:bg-[#F6FAF7]';
}

function DueDateCell({ todo }: { todo: Todo }) {
  if (!todo.dueDate) {
    return <span className="text-[#8A9A8D]">No due date</span>;
  }

  if (isTodoOverdue(todo)) {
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

  return <span>{formatTodoDueDate(todo.dueDate)}</span>;
}

export function TodosTable({ todos }: { todos: Todo[] }) {
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();

  async function update(id: string, status: TodoStatus) {
    try {
      await updateTodo({ todoId: id, data: { status } }).unwrap();
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not update task.'));
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this task?')) return;

    try {
      await deleteTodo(id).unwrap();
      toast.success('Task deleted.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not delete task.'));
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1000px] text-left text-sm">
        <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
          <tr>
            <th className="px-5 py-3">Task</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Due date</th>
            <th className="px-4 py-3">Assigned to</th>
            <th className="px-4 py-3">Medical contact</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E8E0D8]">
          {todos.map((todo) => {
            const overdue = isTodoOverdue(todo);

            return (
              <tr key={todo.id} className={overdue ? 'bg-[#fdf4f2]/70 hover:bg-[#fdf4f2]' : 'hover:bg-[#FDF8F4]'}>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <Link
                      href={todoRoutes.detail(todo.id)}
                      className={`font-semibold hover:underline ${overdue ? 'text-[#9b4336]' : 'text-[#1A2E22]'}`}
                    >
                      {todo.title}
                    </Link>
                    {overdue ? (
                      <span className="rounded-full bg-[#c45c4a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                        Past due
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-4 text-[#5C6D5F]">{TODO_PRIORITY_LABELS[todo.priority]}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">
                  <DueDateCell todo={todo} />
                </td>
                <td className="px-4 py-4 text-[#5C6D5F]">{todo.assignedToName || 'Unassigned'}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{todo.medicalContactName || '-'}</td>
                <td className="px-4 py-4">
                  <ThemedSelect
                    ariaLabel={`Status for ${todo.title}`}
                    value={todo.status}
                    options={TODO_STATUS_OPTIONS}
                    disabled={updateState.isLoading}
                    onChange={(status) => void update(todo.id, status)}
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
                      { label: 'Delete', onSelect: () => remove(todo.id), disabled: deleteState.isLoading, destructive: true },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
