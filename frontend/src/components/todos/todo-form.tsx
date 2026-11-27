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
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import type { ContactRecord } from '@/types/contacts';
import type { Todo, TodoPriority, TodoStatus } from '@/types/todos';

const fieldClass =
  'w-full rounded-lg border border-[#DCE8E0] bg-white px-3 py-2.5 text-sm text-[#20362C] outline-none placeholder:text-[#789087] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20';

const PRIORITIES: TodoPriority[] = ['low', 'medium', 'high'];
const STATUSES: TodoStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];

type TodoFormMode = 'create' | 'edit';
type AssigneeMode = 'unassigned' | 'circle' | 'manual';

/**
 * The option value standing for "whoever is filling in this form".
 *
 * Not a real id. An assignee is stored as a name and an email rather than a foreign key, so
 * assigning a task to yourself needs no new concept -- only somewhere to click. A member id
 * is a uuid, so this cannot collide with one.
 */
const SELF_ASSIGNEE_VALUE = 'self';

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
  // People read better as "Chen, Sarah" in a long list; a business has no surname to lead
  // with, so it falls through to the name the server composed.
  if (contact.contact_type === 'organization') {
    return contact.display_name || contact.email?.trim() || 'Medical contact';
  }

  const lastFirst = [contact.last_name, contact.first_name].map((value) => value?.trim()).filter(Boolean).join(', ');
  return lastFirst || contact.display_name || contact.email?.trim() || 'Medical contact';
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
  const authUser = useAppSelector(selectAuthUser);
  /**
   * The signed-in user, in the shape an assignee is stored in.
   *
   * The account holder owns the profile rather than appearing in `care_circle_members`, so
   * they were absent from a list built only from circle members -- which is why the person
   * who created the profile could raise a task for anybody except themselves. Falling back
   * to the email keeps the option usable on an account with no name set.
   */
  const selfAssignee = useMemo(() => {
    const email = authUser?.email?.trim();
    if (!email) return null;
    return { name: authUser?.fullName?.trim() || email, email };
  }, [authUser?.email, authUser?.fullName]);

  /**
   * The circle row for the signed-in user, when they are a member rather than the owner.
   *
   * A care circle member filling in this form is in both lists, and listing them twice --
   * once as themselves and once by name -- would be its own small bug. This is what the
   * "you" option replaces.
   */
  const selfCircleMember = useMemo(() => {
    if (!selfAssignee) return null;
    const email = selfAssignee.email.toLowerCase();
    return activeCircleMembers.find((member) => member.email.toLowerCase() === email) ?? null;
  }, [activeCircleMembers, selfAssignee]);

  /** Whether the assignee currently held in the form is the signed-in user. */
  const isSelfAssigned = useMemo(() => {
    if (!selfAssignee) return false;
    const email = state.assignedToEmail.trim().toLowerCase();
    if (email) return email === selfAssignee.email.toLowerCase();
    const name = state.assignedToName.trim().toLowerCase();
    return name.length > 0 && name === selfAssignee.name.toLowerCase();
  }, [selfAssignee, state.assignedToEmail, state.assignedToName]);

  const selectedCircleMember = useMemo(
    () =>
      activeCircleMembers.find((member) =>
        state.assignedToEmail
          ? member.email.toLowerCase() === state.assignedToEmail.toLowerCase()
          : member.fullName.trim().toLowerCase() === state.assignedToName.trim().toLowerCase(),
      ),
    [activeCircleMembers, state.assignedToEmail, state.assignedToName],
  );
  // Checked before `selectedCircleMember` on purpose: a member editing their own task should
  // see "you" selected, not their own name a second time.
  const assigneeSelectValue = assigneeMode === 'manual'
    ? 'manual'
    : isSelfAssigned && selfAssignee
    ? SELF_ASSIGNEE_VALUE
    : selectedCircleMember
    ? selectedCircleMember.id
    : state.assignedToName.trim() || state.assignedToEmail.trim()
      ? 'manual'
      : '';
  const showManualAssignee = assigneeSelectValue === 'manual';

  const profileOptions = useMemo<ThemedSelectOption<string>[]>(
    () => [
      { value: '', label: 'Select care recipient' },
      ...editableProfiles.map((profile) => ({ value: profile.id, label: profile.fullName })),
    ],
    [editableProfiles],
  );
  const assigneeOptions = useMemo<ThemedSelectOption<string>[]>(
    () => [
      { value: '', label: 'Unassigned' },
      // Straight after "Unassigned", because taking a task on yourself is the common case
      // and -- for the account holder, who is not a circle member -- the only way to do it.
      ...(selfAssignee ? [{ value: SELF_ASSIGNEE_VALUE, label: `${selfAssignee.name} (you)` }] : []),
      ...activeCircleMembers
        .filter((member) => member.id !== selfCircleMember?.id)
        .map((member) => ({
          value: member.id,
          label: `${member.fullName}${member.role ? ` (${member.role})` : ''}`,
        })),
      { value: 'manual', label: 'Enter a name manually' },
    ],
    [activeCircleMembers, selfAssignee, selfCircleMember],
  );
  const medicalContactOptions = useMemo<ThemedSelectOption<string>[]>(
    () => [
      { value: '', label: 'No medical contact' },
      ...sortedMedicalContacts.map((contact) => ({ value: contact.id, label: formatMedicalContactName(contact) })),
    ],
    [sortedMedicalContacts],
  );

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

  // A task loaded for editing starts as 'manual', because all the form has is a name and an
  // email. If those turn out to belong to a circle member, or to the person editing, the
  // select should show that entry rather than the free-text box.
  useEffect(() => {
    if (assigneeMode !== 'manual') return;
    if (isSelfAssigned || (state.assignedToEmail && selectedCircleMember)) {
      setAssigneeMode('circle');
    }
  }, [assigneeMode, isSelfAssigned, selectedCircleMember, state.assignedToEmail]);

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

    if (value === SELF_ASSIGNEE_VALUE) {
      if (!selfAssignee) return;
      setAssigneeMode('circle');
      setState((current) => ({
        ...current,
        assignedToName: selfAssignee.name,
        assignedToEmail: selfAssignee.email,
      }));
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

  const labelClass = 'mb-1.5 block text-sm font-medium text-[#20362C]';
  const hintClass = 'mt-1.5 text-xs leading-5 text-[#8A9A8D]';
  const isEdit = mode === 'edit';

  // One form for both modes. Create and edit used to be separate blocks of markup in two
  // different visual languages — the edit page still had serif section headings, pill
  // buttons, and the older palette — which is the mismatch this collapses. Mode now decides
  // only what differs: whether status can be set, what the submit button says, and whether
  // there is a task to navigate back to.
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Task details</h2>
        <p className="mt-1 text-sm text-[#789087]">What needs doing, and anything the person doing it should know.</p>

        <div className="mt-5 space-y-5">
          <div>
            <label className={labelClass} htmlFor="todo-title">
              Task title <span className="text-[#b85a2c]">*</span>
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
            <label className={labelClass} htmlFor="todo-description">
              Description
            </label>
            <textarea
              id="todo-description"
              rows={4}
              value={state.description}
              onChange={(event) => setField('description', event.target.value)}
              className={fieldClass}
              placeholder="Additional steps, notes, or context for the care team..."
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Priority and timing</h2>
        <p className="mt-1 text-sm text-[#789087]">Keep urgency visible so the right task is picked up first.</p>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <p className={labelClass}>Priority</p>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((priority) => (
                <button
                  key={priority}
                  type="button"
                  aria-pressed={state.priority === priority}
                  onClick={() => setField('priority', priority)}
                  className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                    state.priority === priority
                      ? 'border-[#0B8738] bg-[#0B8738] text-white'
                      : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                  }`}
                >
                  {TODO_PRIORITY_LABELS[priority]}
                </button>
              ))}
            </div>
          </div>

          {isEdit ? (
            <div>
              <p className={labelClass}>Status</p>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={state.status === status}
                    onClick={() => setField('status', status)}
                    className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                      state.status === status
                        ? 'border-[#0B8738] bg-[#0B8738] text-white'
                        : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                    }`}
                  >
                    {TODO_STATUS_LABELS[status]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <label className={labelClass} htmlFor="todo-due-date">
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
        </div>
      </section>

      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Who is it for, and who is it assigned to</h2>
        <p className="mt-1 text-sm text-[#789087]">Tasks stay attached to a care profile so the whole circle sees them.</p>

        <div className="mt-5 space-y-5">
          <div>
            <label className={labelClass} htmlFor="todo-assigned-profile">
              Care recipient <span className="text-[#b85a2c]">*</span>
            </label>
            <ThemedSelect
              id="todo-assigned-profile"
              ariaLabel="Care recipient"
              value={state.assignedProfileId}
              options={profileOptions}
              onChange={handleAssignedProfileSelect}
              variant="field"
              chevronVariant="card"
              menuWidth={360}
            />
            <p className={hintClass}>The task appears whenever this profile is the active one.</p>
          </div>

          <div>
            <label className={labelClass} htmlFor="todo-assignee">
              Assign caregiver
            </label>
            <ThemedSelect
              id="todo-assignee"
              ariaLabel="Assign caregiver"
              value={assigneeSelectValue}
              options={assigneeOptions}
              onChange={handleAssigneeSelect}
              variant="field"
              chevronVariant="card"
              menuWidth={360}
            />
            {showManualAssignee ? (
              <div className="mt-3 max-w-sm">
                <label className={labelClass} htmlFor="todo-assignee-name">
                  Caregiver name
                </label>
                <input
                  id="todo-assignee-name"
                  value={state.assignedToName}
                  onChange={(event) =>
                    setState((current) => ({ ...current, assignedToName: event.target.value, assignedToEmail: '' }))
                  }
                  className={fieldClass}
                  placeholder="e.g. Tammy Buckets"
                />
              </div>
            ) : null}
            <p className={hintClass}>
              Someone from this profile&apos;s care circle, or a name typed in for someone without an account.
            </p>
          </div>

          <div>
            <label className={labelClass} htmlFor="todo-medical-contact">
              Medical contact
            </label>
            <ThemedSelect
              id="todo-medical-contact"
              ariaLabel="Medical contact"
              value={state.medicalContactId}
              options={medicalContactOptions}
              onChange={(value) => setField('medicalContactId', value)}
              variant="field"
              chevronVariant="card"
              menuWidth={360}
            />
            <p className={hintClass}>Medical contacts come from the Contacts module.</p>
          </div>

          <div className="flex items-center gap-3 border-t border-[#DCE8E0] pt-5">
            <button
              type="button"
              role="switch"
              aria-label="Notify when completed"
              aria-checked={state.notifyOnComplete}
              onClick={() => setField('notifyOnComplete', !state.notifyOnComplete)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
                state.notifyOnComplete ? 'bg-[#0B8738]' : 'bg-[#DCE8E0]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                  state.notifyOnComplete ? 'left-5' : 'left-0.5'
                }`}
              />
            </button>
            <span className="text-sm text-[#5C6D5F]">Notify the care team when this task is completed</span>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {isEdit && hasUnsavedChanges && !busy ? (
            <p className="text-xs font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {isEdit && todo ? (
            <Link
              href={todoRoutes.detail(todo.id)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
            >
              Back to task
            </Link>
          ) : (
            <button
              type="button"
              onClick={onSaved}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving...' : isEdit ? 'Update task' : 'Add task'}
          </button>
        </div>
      </div>
    </form>
  );
}
