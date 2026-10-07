'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getTodoErrorMessage, TODO_PRIORITY_LABELS, TODO_STATUS_LABELS } from '@/lib/todos';
import { todoRoutes } from '@/lib/routes';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetContactsQuery } from '@/store/api/contactsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useCreateTodoMutation, useUpdateTodoMutation } from '@/store/api/todosApi';
import type { ContactRecord } from '@/types/contacts';
import type { Todo, TodoPriority, TodoStatus } from '@/types/todos';

const fieldClass =
  'w-full rounded-lg border border-[#DCE8E0] bg-white px-3 py-2.5 text-sm text-[#20362C] outline-none placeholder:text-[#789087] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20';

const PRIORITIES: TodoPriority[] = ['low', 'medium', 'high'];
const STATUSES: TodoStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];

const PRIORITY_BUTTON_CLASSES: Record<TodoPriority, string> = {
  low: 'bg-[#108135] text-white',
  medium: 'bg-[#108135] text-white',
  high: 'bg-[#108135] text-white',
};

const STATUS_BUTTON_CLASSES: Record<TodoStatus, string> = {
  pending: 'bg-[#108135] text-white',
  in_progress: 'bg-[#108135] text-white',
  completed: 'bg-[#108135] text-white',
  cancelled: 'bg-[#108135] text-white',
};

type TodoFormMode = 'create' | 'edit';
type AssigneeMode = 'unassigned' | 'circle' | 'manual';

type TodoEditorState = {
  title: string;
  description: string;
  priority: TodoPriority;
  status: TodoStatus;
  assignedToName: string;
  assignedToEmail: string;
  assignedProfileId: string;
  medicalContactId: string;
  dueDate: string;
  notifyOnComplete: boolean;
};

type Props = {
  mode: TodoFormMode;
  profileId: string;
  profileName?: string | null;
  todo?: Todo;
  onSaved?: () => void;
};

function buildInitialState(todo?: Todo): TodoEditorState {
  return {
    title: todo?.title ?? '',
    description: todo?.description ?? '',
    priority: todo?.priority ?? 'medium',
    status: todo?.status ?? 'pending',
    assignedToName: todo?.assignedToName ?? '',
    assignedToEmail: todo?.assignedToEmail ?? '',
    assignedProfileId: todo?.profileId ?? '',
    medicalContactId: todo?.medicalContactId ?? '',
    dueDate: todo?.dueDate ?? '',
    notifyOnComplete: todo?.notifyOnComplete ?? false,
  };
}

function formatMedicalContactName(contact: ContactRecord) {
  const lastFirst = [contact.last_name, contact.first_name].map((value) => value?.trim()).filter(Boolean).join(', ');
  return lastFirst || contact.organization?.trim() || contact.email?.trim() || 'Medical contact';
}

function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">{title}</h3>
      {description ? <p className="mt-1 text-xs text-[#5c6d5f]">{description}</p> : null}
    </div>
  );
}

export function TodoForm({ mode, profileId, profileName, todo, onSaved }: Props) {
  const router = useRouter();
  const [createTodo, createState] = useCreateTodoMutation();
  const [updateTodo, updateState] = useUpdateTodoMutation();
  const { data: profiles = [] } = useGetProfilesQuery();
  const [state, setState] = useState<TodoEditorState>(() => buildInitialState(todo));
  const [assigneeMode, setAssigneeMode] = useState<AssigneeMode>(() => (todo?.assignedToName || todo?.assignedToEmail ? 'manual' : 'unassigned'));
  const editableProfiles = useMemo(() => profiles.filter((profile) => profile.canEdit), [profiles]);
  const taskProfileId = state.assignedProfileId || profileId;
  const { data: circleMembers = [] } = useGetCircleMembersQuery(taskProfileId, { skip: !taskProfileId });
  const { data: medicalContacts = [] } = useGetContactsQuery({ category: 'medical' });
  const sortedMedicalContacts = useMemo(
    () => [...medicalContacts].sort((a, b) => formatMedicalContactName(a).localeCompare(formatMedicalContactName(b))),
    [medicalContacts],
  );
  const activeCircleMembers = useMemo(
    () => circleMembers.filter((member) => member.status === 'active' && member.inviteAccepted),
    [circleMembers],
  );
  const selectedCircleMember = useMemo(
    () =>
      activeCircleMembers.find((member) =>
        state.assignedToEmail
          ? member.email.toLowerCase() === state.assignedToEmail.toLowerCase()
          : member.fullName.trim().toLowerCase() === state.assignedToName.trim().toLowerCase(),
      ),
    [activeCircleMembers, state.assignedToEmail, state.assignedToName],
  );
  const assigneeSelectValue = assigneeMode === 'manual'
    ? 'manual'
    : selectedCircleMember
    ? selectedCircleMember.id
    : state.assignedToName.trim() || state.assignedToEmail.trim()
      ? 'manual'
      : '';
  const showManualAssignee = assigneeSelectValue === 'manual';

  const busy = createState.isLoading || updateState.isLoading;
  const initialSnapshot = useMemo(() => JSON.stringify(buildInitialState(todo)), [todo]);
  const currentSnapshot = useMemo(() => JSON.stringify(state), [state]);
  const hasUnsavedChanges = mode === 'edit' ? initialSnapshot !== currentSnapshot : false;

  useEffect(() => {
    if (!editableProfiles.length) {
      return;
    }

    const selectedIsEditable = editableProfiles.some((profile) => profile.id === state.assignedProfileId);
    if (selectedIsEditable) {
      return;
    }

    const activeEditableProfile = editableProfiles.find((profile) => profile.id === profileId);
    setState((current) => ({
      ...current,
      assignedProfileId: activeEditableProfile?.id ?? editableProfiles[0].id,
    }));
  }, [editableProfiles, profileId, state.assignedProfileId]);

  useEffect(() => {
    if (!state.medicalContactId) {
      return;
    }

    const selectedContactExists = sortedMedicalContacts.some((contact) => contact.id === state.medicalContactId);
    if (!selectedContactExists) {
      setField('medicalContactId', '');
    }
  }, [sortedMedicalContacts, state.medicalContactId]);

  useEffect(() => {
    if (mode !== 'edit' || !hasUnsavedChanges || busy) {
      return;
    }

    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    const clickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      const sameOrigin = href.startsWith('/') || href.startsWith(window.location.origin);
      if (!sameOrigin) return;
      const confirmed = window.confirm('You have unsaved changes. Leave this page anyway?');
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('click', clickCapture, true);

    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('click', clickCapture, true);
    };
  }, [busy, hasUnsavedChanges, mode]);

  useEffect(() => {
    if (todo) {
      setState(buildInitialState(todo));
      setAssigneeMode(todo.assignedToName || todo.assignedToEmail ? 'manual' : 'unassigned');
    }
  }, [todo]);

  useEffect(() => {
    if (assigneeMode === 'manual' && state.assignedToEmail && selectedCircleMember) {
      setAssigneeMode('circle');
    }
  }, [assigneeMode, selectedCircleMember, state.assignedToEmail]);

  function setField<K extends keyof TodoEditorState>(key: K, value: TodoEditorState[K]) {
    setState((current) => ({ ...current, [key]: value }));
  }

  function handleAssignedProfileSelect(value: string) {
    setState((current) => ({ ...current, assignedProfileId: value }));
  }

  function handleAssigneeSelect(value: string) {
    if (!value) {
      setAssigneeMode('unassigned');
      setState((current) => ({ ...current, assignedToName: '', assignedToEmail: '' }));
      return;
    }

    if (value === 'manual') {
      setAssigneeMode('manual');
      setState((current) => ({ ...current, assignedToEmail: '' }));
      return;
    }

    const member = activeCircleMembers.find((circleMember) => circleMember.id === value);
    if (!member) {
      return;
    }

    setAssigneeMode('circle');
    setState((current) => ({
      ...current,
      assignedToName: member.fullName,
      assignedToEmail: member.email,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = state.title.trim();
    if (!trimmedTitle) {
      toast.error('Please enter a task title.');
      return;
    }

    const taskProfileId = state.assignedProfileId.trim();
    if (!taskProfileId) {
      toast.error('Please select a care recipient for this task.');
      return;
    }

    const payload = {
      profileId: taskProfileId,
      title: trimmedTitle,
      description: state.description.trim() || undefined,
      priority: state.priority,
      status: state.status,
      assignedToName: state.assignedToName.trim(),
      assignedToEmail: state.assignedToEmail.trim(),
      medicalContactId: state.medicalContactId || null,
      dueDate: state.dueDate || undefined,
      notifyOnComplete: state.notifyOnComplete,
    };

    try {
      if (mode === 'create') {
        const created = await createTodo(payload).unwrap();
        toast.success('Task saved.');
        if (onSaved) {
          onSaved();
          return;
        }
        router.push(todoRoutes.detail(created.id));
        return;
      }

      if (!todo) {
        toast.error('Task record is missing.');
        return;
      }

      const updated = await updateTodo({
        todoId: todo.id,
        data: payload,
      }).unwrap();

      setState(buildInitialState(updated));
      toast.success('Task updated.');
    } catch (error) {
      toast.error(getTodoErrorMessage(error, 'Could not save this task.'));
    }
  }

  if (mode === 'create') {
    const labelClass = 'mb-1.5 block text-sm font-medium text-[#20362C]';
    return (
      <form onSubmit={handleSubmit} className="space-y-6">
        <div><label className={labelClass} htmlFor="todo-title">Task title <span className="text-[#b85a2c]">*</span></label><input id="todo-title" value={state.title} onChange={(event) => setField('title', event.target.value)} className={fieldClass} placeholder="e.g. Schedule cardiology appointment" required /></div>
        <div><label className={labelClass} htmlFor="todo-description">Description</label><textarea id="todo-description" rows={4} value={state.description} onChange={(event) => setField('description', event.target.value)} className={fieldClass} placeholder="Additional details or instructions..." /></div>
        <div>
          <p className={labelClass}>Priority</p>
          <div className="flex flex-wrap gap-2">{PRIORITIES.map((priority) => <button key={priority} type="button" onClick={() => setField('priority', priority)} className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${state.priority === priority ? `${PRIORITY_BUTTON_CLASSES[priority]} border-[#108135]` : 'border-[#B8D9C2] bg-white text-[#108135] hover:bg-[#F1F8F3]'}`}>{TODO_PRIORITY_LABELS[priority]}</button>)}</div>
        </div>
        <div><label className={labelClass} htmlFor="todo-due-date">Due date</label><input id="todo-due-date" type="date" value={state.dueDate} onChange={(event) => setField('dueDate', event.target.value)} className={fieldClass} /></div>
        <div>
          <label className={labelClass} htmlFor="todo-assigned-profile">Assign to care recipient</label>
          <select id="todo-assigned-profile" value={state.assignedProfileId} onChange={(event) => handleAssignedProfileSelect(event.target.value)} className={fieldClass}>
            <option value="">Select care recipient</option>
            {editableProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.fullName}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="todo-assignee">Assign caregiver</label>
          <select id="todo-assignee" value={assigneeSelectValue} onChange={(event) => handleAssigneeSelect(event.target.value)} className={fieldClass}>
            <option value="">Unassigned</option>
            {activeCircleMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}{member.role ? ` (${member.role})` : ''}
              </option>
            ))}
            <option value="manual">Enter a name manually</option>
          </select>
          {showManualAssignee ? (
            <div className="mt-3">
              <label className={labelClass} htmlFor="todo-assignee-name">Caregiver name</label>
              <input
                id="todo-assignee-name"
                value={state.assignedToName}
                onChange={(event) => setState((current) => ({ ...current, assignedToName: event.target.value, assignedToEmail: '' }))}
                className={fieldClass}
                placeholder="e.g. Tammy Buckets"
              />
            </div>
          ) : null}
          <p className="mt-1 text-xs text-[#8A9A8D]">Choose someone from this profile&apos;s care circle or enter a caregiver name manually.</p>
        </div>
        <div>
          <label className={labelClass} htmlFor="todo-medical-contact">Medical contact</label>
          <select id="todo-medical-contact" value={state.medicalContactId} onChange={(event) => setField('medicalContactId', event.target.value)} className={fieldClass}>
            <option value="">No medical contact</option>
            {sortedMedicalContacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {formatMedicalContactName(contact)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-[#8A9A8D]">Shows Medical category contacts from the Contacts module.</p>
        </div>
        <div className="flex items-center gap-3"><button type="button" role="switch" aria-checked={state.notifyOnComplete} onClick={() => setField('notifyOnComplete', !state.notifyOnComplete)} className={`relative h-6 w-11 rounded-full ${state.notifyOnComplete ? 'bg-[#108135]' : 'bg-[#DCE8E0]'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${state.notifyOnComplete ? 'left-5' : 'left-0.5'}`} /></button><span className="text-sm text-[#5C6D5F]">Notify when completed</span></div>
        <div className="flex justify-end gap-3 border-t border-[#DCE8E0] pt-5"><button type="button" onClick={onSaved} className="rounded-lg border border-[#DCE8E0] bg-white px-5 py-2.5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F1F8F3]">Cancel</button><button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-[#108135] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"><span aria-hidden className="text-lg font-semibold leading-none">+</span>{busy ? 'Saving...' : 'Add task'}</button></div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <SectionTitle
          title="Task details"
          description="Update the task details, responsibility, and timeline in one place."
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-title">
            Task title
          </label>
          <input
            id="todo-title"
            value={state.title}
            onChange={(event) => setField('title', event.target.value)}
            className={fieldClass}
            placeholder="e.g. Schedule cardiology follow-up"
            autoComplete="off"
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-description">
            Description
          </label>
          <textarea
            id="todo-description"
            rows={4}
            value={state.description}
            onChange={(event) => setField('description', event.target.value)}
            className={fieldClass}
            placeholder="Additional steps, notes, or context for the caregiver team..."
          />
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Priority & progress" description="Keep urgency visible so the right task is handled at the right time." />

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-[#2d4a38]">Priority</label>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((priority) => (
                <button
                  key={priority}
                  type="button"
                  onClick={() => setField('priority', priority)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors border ${
                    state.priority === priority
                      ? `${PRIORITY_BUTTON_CLASSES[priority]} border-[#3B6B4E]`
                      : 'border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                  }`}
                >
                  {TODO_PRIORITY_LABELS[priority]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-[#2d4a38]">Status</label>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setField('status', status)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors border ${
                    state.status === status
                      ? `${STATUS_BUTTON_CLASSES[status]} border-[#3B6B4E]`
                      : 'border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                  }`}
                >
                  {TODO_STATUS_LABELS[status]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Assignment & timing" description="Record who owns the task and when it should be done." />

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-assigned-profile">
            Assign to care recipient
          </label>
          <select
            id="todo-assigned-profile"
            value={state.assignedProfileId}
            onChange={(event) => handleAssignedProfileSelect(event.target.value)}
            className={fieldClass}
          >
            <option value="">Select care recipient</option>
            {editableProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.fullName}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-[#8A9A8D]">
            Tasks assigned to a care recipient also appear when that profile is selected.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-assignee">
            Assign caregiver
          </label>
          <select
            id="todo-assignee"
            value={assigneeSelectValue}
            onChange={(event) => handleAssigneeSelect(event.target.value)}
            className={fieldClass}
          >
            <option value="">Unassigned</option>
            {activeCircleMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}{member.role ? ` (${member.role})` : ''}
              </option>
            ))}
            <option value="manual">Enter a name manually</option>
          </select>
          {showManualAssignee ? (
            <div className="mt-3 max-w-sm">
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-assignee-name">
                Caregiver name
              </label>
              <input
                id="todo-assignee-name"
                value={state.assignedToName}
                onChange={(event) => setState((current) => ({ ...current, assignedToName: event.target.value, assignedToEmail: '' }))}
                className={fieldClass}
                placeholder="e.g. Tammy Buckets"
              />
            </div>
          ) : null}
          <p className="mt-1 text-xs text-[#8A9A8D]">
            Choose someone from this profile&apos;s care circle or enter a caregiver name manually.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-medical-contact">
            Medical contact
          </label>
          <select
            id="todo-medical-contact"
            value={state.medicalContactId}
            onChange={(event) => setField('medicalContactId', event.target.value)}
            className={fieldClass}
          >
            <option value="">No medical contact</option>
            {sortedMedicalContacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {formatMedicalContactName(contact)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-[#8A9A8D]">
            Shows Medical category contacts from the Contacts module.
          </p>
        </div>

        <div className="max-w-xs">
          <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="todo-due-date">
            Due date
          </label>
          <input
            id="todo-due-date"
            type="date"
            value={state.dueDate}
            onChange={(event) => setField('dueDate', event.target.value)}
            className={fieldClass}
          />
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
        <SectionTitle title="Follow-up" description="Use this when the care team should be notified once the task is completed." />

        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-label="Notify when completed"
            aria-checked={state.notifyOnComplete}
            onClick={() => setField('notifyOnComplete', !state.notifyOnComplete)}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
              state.notifyOnComplete ? 'bg-[#3B6B4E]' : 'bg-[#E8E0D8]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                state.notifyOnComplete ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <span className="text-sm text-[#5C6D5F]">Notify when completed</span>
        </div>
      </section>

      <div className="flex flex-col gap-3 border-t border-[#E8E0D8] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#5c6d5f]">Tasks stay connected to the selected care profile so everyone can stay aligned.</p>
          {mode === 'edit' && hasUnsavedChanges && !busy ? (
            <p className="mt-1 text-xs font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {mode === 'edit' && todo ? (
            <Link
              href={todoRoutes.detail(todo.id)}
              className="rounded-full border border-[#e6ddd3] bg-white px-5 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to task
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Update task'}
          </button>
        </div>
      </div>
    </form>
  );
}
