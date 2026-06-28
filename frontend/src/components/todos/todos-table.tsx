'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { formatTodoDueDate, getTodoErrorMessage, TODO_PRIORITY_LABELS, TODO_STATUS_LABELS } from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import { useDeleteTodoMutation, useUpdateTodoMutation } from '@/store/api/todosApi';
import type { Todo, TodoStatus } from '@/types/todos';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';

export function TodosTable({ todos }: { todos: Todo[] }) {
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const [deleteTodo, deleteState] = useDeleteTodoMutation();
  async function update(id: string, status: TodoStatus) { try { await updateTodo({ todoId: id, data: { status } }).unwrap(); } catch (error) { toast.error(getTodoErrorMessage(error, 'Could not update task.')); } }
  async function remove(id: string) { if (!window.confirm('Delete this task?')) return; try { await deleteTodo(id).unwrap(); toast.success('Task deleted.'); } catch (error) { toast.error(getTodoErrorMessage(error, 'Could not delete task.')); } }
  return <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]"><tr><th className="px-5 py-3">Task</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Due date</th><th className="px-4 py-3">Assigned to</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-[#E8E0D8]">{todos.map((todo) => <tr key={todo.id} className="hover:bg-[#FDF8F4]"><td className="px-5 py-4"><Link href={todoRoutes.detail(todo.id)} className="font-semibold text-[#1A2E22] hover:underline">{todo.title}</Link></td><td className="px-4 py-4 text-[#5C6D5F]">{TODO_PRIORITY_LABELS[todo.priority]}</td><td className="px-4 py-4 text-[#5C6D5F]">{formatTodoDueDate(todo.dueDate)}</td><td className="px-4 py-4 text-[#5C6D5F]">{todo.assignedProfileName || todo.assignedToName || 'Unassigned'}</td><td className="px-4 py-4"><select value={todo.status} disabled={updateState.isLoading} onChange={(event) => void update(todo.id, event.target.value as TodoStatus)} className="rounded-full border border-[#E8E0D8] bg-white px-3 py-2 text-xs font-semibold"><option value="pending">{TODO_STATUS_LABELS.pending}</option><option value="in_progress">{TODO_STATUS_LABELS.in_progress}</option><option value="completed">{TODO_STATUS_LABELS.completed}</option><option value="cancelled">{TODO_STATUS_LABELS.cancelled}</option></select></td><td className="px-5 py-4"><TableActionsMenu label={`Actions for ${todo.title}`} items={[{ label: 'Open task', href: todoRoutes.detail(todo.id) }, { label: 'Edit', href: todoRoutes.edit(todo.id) }, { label: 'Delete', onSelect: () => remove(todo.id), disabled: deleteState.isLoading, destructive: true }]} /></td></tr>)}</tbody></table></div>;
}
