'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import {
  type TodoRow,
  type TodoStatus,
  updateTodoStatus,
  deleteTodo,
} from '@/app/actions/todos'
import {
  type TodoPriority,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  STATUS_LABELS,
  isOverdue,
  daysUntilDue,
} from '@/lib/todos-utils'
import { TodoForm } from '@/components/todos/todo-form'

type Props = {
  initialTodos: TodoRow[]
  profiles: { id: string; full_name: string }[]
  circleMembers: { email: string; full_name: string }[]
  defaultProfileId?: string
}

const STATUS_FILTERS: (TodoStatus | null)[] = [null, 'pending', 'in_progress', 'completed']

function PriorityBadge({ priority }: { priority: TodoPriority }) {
  const colors = PRIORITY_COLORS[priority]
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}>
      {PRIORITY_LABELS[priority]}
    </span>
  )
}

function DueDateBadge({ todo }: { todo: TodoRow }) {
  if (!todo.due_date) return null
  const overdue = isOverdue(todo)
  const days = daysUntilDue(todo)

  if (overdue) {
    return (
      <span className="rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-2.5 py-0.5 text-xs font-semibold text-[#9b4336]">
        Overdue {Math.abs(days!)} day{Math.abs(days!) === 1 ? '' : 's'}
      </span>
    )
  }
  if (days === 0) return <span className="rounded-full border border-[#F2A97E]/50 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">Due today</span>
  if (days! <= 3) return <span className="rounded-full border border-[#E8B86D]/50 bg-[#FEF7E8] px-2.5 py-0.5 text-xs font-semibold text-[#9b6a18]">Due in {days} days</span>
  return (
    <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-semibold text-[#5C6D5F]">
      Due {new Date(todo.due_date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
    </span>
  )
}

function TodoCard({
  todo,
  profiles,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  todo: TodoRow
  profiles: { id: string; full_name: string }[]
  onStatusChange: (id: string, status: TodoStatus) => void
  onEdit: (todo: TodoRow) => void
  onDelete: (id: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const overdue = isOverdue(todo)
  const profileName = profiles.find((p) => p.id === todo.profile_id)?.full_name

  return (
    <article className={`rounded-2xl border bg-white shadow-sm transition-all duration-200 ${overdue ? 'border-[#c45c4a]/40' : 'border-[#E8E0D8]'}`}>
      <div className="flex cursor-pointer items-start gap-3 p-4" onClick={() => setExpanded((v) => !v)}>
        {/* Status toggle checkbox */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            const next: TodoStatus = todo.status === 'completed' ? 'pending'
              : todo.status === 'pending' ? 'in_progress'
              : 'completed'
            onStatusChange(todo.id, next)
          }}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            todo.status === 'completed'
              ? 'border-[#A89CC8] bg-[#A89CC8] text-white'
              : todo.status === 'in_progress'
              ? 'border-[#7BAE8A] bg-[#7BAE8A] text-white'
              : 'border-[#E8E0D8] bg-white'
          }`}
          aria-label={`Mark as ${todo.status === 'completed' ? 'pending' : 'complete'}`}
        >
          {todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '→' : ''}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className={`text-sm font-medium ${todo.status === 'completed' ? 'line-through text-[#8A9A8D]' : 'text-[#1A2E22]'}`}>
              {todo.title}
            </p>
            <span className={`text-[#8A9A8D] transition-transform duration-200 text-xs ${expanded ? 'rotate-180' : ''}`} aria-hidden>▼</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={todo.priority} />
            <DueDateBadge todo={todo} />
            {todo.assigned_to_name ? (
              <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs text-[#5C6D5F]">
                → {todo.assigned_to_name}
              </span>
            ) : null}
            {profileName ? (
              <span className="rounded-full border border-[#E8E0D8] bg-white px-2.5 py-0.5 text-xs text-[#8A9A8D]">
                {profileName}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] px-4 pb-4 pt-3">
          {todo.description ? (
            <p className="mb-3 text-sm leading-relaxed text-[#5C6D5F]">{todo.description}</p>
          ) : null}
          <dl className="mb-3 space-y-1 text-sm">
            {todo.assigned_by_name ? (
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-[#8A9A8D]">Assigned by</dt><dd className="text-[#1A2E22]">{todo.assigned_by_name}</dd></div>
            ) : null}
            {todo.due_date ? (
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-[#8A9A8D]">Due date</dt><dd className="text-[#1A2E22]">{new Date(todo.due_date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}</dd></div>
            ) : null}
            {todo.completed_at ? (
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-[#8A9A8D]">Completed</dt><dd className="text-[#1A2E22]">{new Date(todo.completed_at).toLocaleDateString()}</dd></div>
            ) : null}
          </dl>

          {/* Status selector */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(['pending', 'in_progress', 'completed', 'cancelled'] as TodoStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onStatusChange(todo.id, s)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors border ${
                  todo.status === s
                    ? 'bg-[#1A2E22] text-white border-transparent'
                    : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
                }`}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => onEdit(todo)}
              className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8] transition-colors">
              Edit
            </button>
            <button type="button" onClick={() => onDelete(todo.id)}
              className="rounded-full border border-[#c45c4a]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] transition-colors">
              Delete
            </button>
          </div>
        </div>
      ) : null}
    </article>
  )
}

export function TodosClient({
  initialTodos,
  profiles,
  circleMembers,
  defaultProfileId,
}: Props) {
  const [todos, setTodos] = useState<TodoRow[]>(initialTodos)
  const [statusFilter, setStatusFilter] = useState<TodoStatus | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingTodo, setEditingTodo] = useState<TodoRow | null>(null)
  const [, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!showForm) {
      previousFocusRef.current?.focus()
      return
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const modal = modalRef.current
    if (!modal) return
    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    focusable[0]?.focus()

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShowForm(false)
        setEditingTodo(null)
        return
      }
      if (e.key !== 'Tab') return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    modal.addEventListener('keydown', handleKeyDown)
    return () => modal.removeEventListener('keydown', handleKeyDown)
  }, [showForm])

  function showSuccess(msg: string) {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 3000)
  }

  const filtered = todos.filter((t) => {
    if (statusFilter && t.status !== statusFilter) return false
    return true
  })

  const overdueCount = todos.filter((t) => isOverdue(t)).length

  function handleSaved() {
    setShowForm(false)
    setEditingTodo(null)
    showSuccess(editingTodo ? 'Task updated.' : 'Task added.')
    window.location.reload()
  }

  function handleStatusChange(id: string, status: TodoStatus) {
    startTransition(async () => {
      const res = await updateTodoStatus(id, status)
      if (res.error) return
      setTodos((prev) => prev.map((t) =>
        t.id === id ? { ...t, status, completed_at: status === 'completed' ? new Date().toISOString() : null } : t
      ))
    })
  }

  function handleDelete(id: string) {
    if (!window.confirm('Delete this task?')) return
    startTransition(async () => {
      const res = await deleteTodo(id)
      if (res.error) return
      setTodos((prev) => prev.filter((t) => t.id !== id))
      showSuccess('Task deleted.')
    })
  }

  return (
    <div>
      {successMsg ? (
        <div className="mb-4 rounded-xl border border-[#7BAE8A]/40 bg-[#EBF4EE] px-4 py-3 text-sm font-medium text-[#2d5c3d]">✓ {successMsg}</div>
      ) : null}

      {overdueCount > 0 ? (
        <div className="mb-4 rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
          ⚠ {overdueCount} overdue task{overdueCount === 1 ? '' : 's'} — please review and update.
        </div>
      ) : null}

      {/* Filters + Add */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <button key={s ?? 'all'} type="button" onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === s ? 'bg-[#1A2E22] text-white' : 'border border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
              }`}>
              {s ? STATUS_LABELS[s] : 'All'}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setEditingTodo(null); setShowForm(true) }}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F2A97E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-px hover:opacity-95">
          + Add task
        </button>
      </div>

      {/* Todo list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
          <p className="text-[#5C6D5F]">{statusFilter ? `No ${STATUS_LABELS[statusFilter].toLowerCase()} tasks.` : 'No tasks yet.'}</p>
          {!statusFilter ? (
            <button type="button" onClick={() => { setEditingTodo(null); setShowForm(true) }}
              className="mt-4 inline-flex rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4A7A5C]">
              Add first task
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((todo) => (
            <TodoCard
              key={todo.id}
              todo={todo}
              profiles={profiles}
              onStatusChange={handleStatusChange}
              onEdit={(t) => { setEditingTodo(t); setShowForm(true) }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Form modal */}
      {showForm ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => { setShowForm(false); setEditingTodo(null) }} aria-hidden />
          <div ref={modalRef} className="relative w-full max-w-lg rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl overflow-y-auto max-h-[90vh]">
            <h2 className="font-display text-xl text-[#1A2E22] mb-5">
              {editingTodo ? 'Edit task' : 'Add task'}
            </h2>
            <TodoForm
              profiles={profiles}
              circleMembers={circleMembers}
              initialValues={editingTodo ?? undefined}
              defaultProfileId={defaultProfileId}
              onSaved={handleSaved}
              onCancel={() => { setShowForm(false); setEditingTodo(null) }}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
