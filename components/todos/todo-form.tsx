'use client'

import { useState, useTransition } from 'react'
import {
  type TodoPriority,
  type TodoRow,
  type UpsertTodoInput,
  upsertTodo,
} from '@/app/actions/todos'
import { PRIORITY_LABELS } from '@/lib/todos-utils'

type Props = {
  profiles: { id: string; full_name: string }[]
  circleMembers: { email: string; full_name: string }[]
  initialValues?: Partial<TodoRow>
  defaultProfileId?: string
  onSaved: (id: string) => void
  onCancel: () => void
}

const PRIORITIES: TodoPriority[] = ['low', 'medium', 'high']

const PRIORITY_STYLES: Record<TodoPriority, string> = {
  low: 'bg-[#EBF4EE] text-[#2d5c3d]',
  medium: 'bg-[#FEF7E8] text-[#9b6a18]',
  high: 'bg-[#fdf4f2] text-[#9b4336]',
}

export function TodoForm({
  profiles,
  circleMembers,
  initialValues,
  defaultProfileId,
  onSaved,
  onCancel,
}: Props) {
  const [title, setTitle] = useState(initialValues?.title ?? '')
  const [description, setDescription] = useState(initialValues?.description ?? '')
  const [priority, setPriority] = useState<TodoPriority>(initialValues?.priority ?? 'medium')
  const [profileId, setProfileId] = useState(initialValues?.profile_id ?? defaultProfileId ?? profiles[0]?.id ?? '')
  const [assignedToEmail, setAssignedToEmail] = useState(initialValues?.assigned_to_email ?? '')
  const [assignedToName, setAssignedToName] = useState(initialValues?.assigned_to_name ?? '')
  const [dueDate, setDueDate] = useState(initialValues?.due_date ?? '')
  const [notifyOnComplete, setNotifyOnComplete] = useState(initialValues?.notify_on_complete ?? false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const inputClass = 'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  function handleMemberSelect(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value
    if (!val) { setAssignedToEmail(''); setAssignedToName(''); return }
    const member = circleMembers.find((m) => m.email === val)
    if (member) { setAssignedToEmail(member.email); setAssignedToName(member.full_name) }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const input: UpsertTodoInput = {
      id: initialValues?.id,
      profileId,
      title,
      description,
      priority,
      assignedToEmail,
      assignedToName,
      dueDate,
      notifyOnComplete,
    }
    startTransition(async () => {
      const res = await upsertTodo(input)
      if (res.error) { setError(res.error); return }
      onSaved(res.id!)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <p role="alert" className="rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p>
      ) : null}

      {/* Care profile */}
      {profiles.length > 1 ? (
        <div>
          <label className={labelClass} htmlFor="t-profile">Care profile</label>
          <select id="t-profile" value={profileId} onChange={(e) => setProfileId(e.target.value)} className={inputClass} disabled={isPending}>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </div>
      ) : null}

      {/* Title */}
      <div>
        <label className={labelClass} htmlFor="t-title">Task title <span className="text-[#b85a2c]">*</span></label>
        <input id="t-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="e.g. Schedule cardiology appointment" disabled={isPending} />
      </div>

      {/* Description */}
      <div>
        <label className={labelClass} htmlFor="t-desc">Description</label>
        <textarea id="t-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} placeholder="Additional details or instructions..." disabled={isPending} />
      </div>

      {/* Priority */}
      <div>
        <label className={labelClass}>Priority</label>
        <div className="flex gap-2">
          {PRIORITIES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriority(p)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors border ${
                priority === p
                  ? `${PRIORITY_STYLES[p]} border-transparent`
                  : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
              }`}
            >
              {PRIORITY_LABELS[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Due date */}
      <div>
        <label className={labelClass} htmlFor="t-due">Due date</label>
        <input id="t-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} disabled={isPending} />
      </div>

      {/* Assign to */}
      <div>
        <label className={labelClass} htmlFor="t-assign">Assign to</label>
        {circleMembers.length > 0 ? (
          <select
            id="t-assign"
            value={assignedToEmail}
            onChange={handleMemberSelect}
            className={inputClass}
            disabled={isPending}
          >
            <option value="">Unassigned</option>
            {circleMembers.map((m) => (
              <option key={m.email} value={m.email}>{m.full_name} ({m.email})</option>
            ))}
          </select>
        ) : (
          <p className="text-sm text-[#8A9A8D]">No care circle members yet. Invite members from the Care Circle page.</p>
        )}
      </div>

      {/* Notify on complete */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-label="Notify when completed"
          aria-checked={notifyOnComplete}
          onClick={() => setNotifyOnComplete((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${notifyOnComplete ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${notifyOnComplete ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
        <span className="text-sm text-[#5C6D5F]">Notify when completed</span>
      </div>

      <div className="flex justify-end gap-3 border-t border-[#E8E0D8] pt-4">
        <button type="button" onClick={onCancel} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8]">Cancel</button>
        <button type="submit" disabled={isPending} className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60">
          {isPending ? 'Saving...' : initialValues?.id ? 'Save changes' : 'Add task'}
        </button>
      </div>
    </form>
  )
}
