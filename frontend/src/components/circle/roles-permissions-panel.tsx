'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { trackEvent } from '@/lib/analytics';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useCreateProfileRoleMutation,
  useDeleteProfileRoleMutation,
  useGetMyProfileAccessQuery,
  useGetProfileRolesQuery,
  useSaveProfileRoleMutation,
} from '@/store/api/profileRolesApi';
import type { ProfileModule, ProfileModuleAction, ProfileRole } from '@/types/profile-roles';

const ACTION_ORDER: ProfileModuleAction[] = ['view', 'add', 'edit', 'delete'];
const ACTION_LABELS: Record<ProfileModuleAction, string> = {
  view: 'View',
  add: 'Add',
  edit: 'Edit',
  delete: 'Delete',
};

function actionLabel(module: ProfileModule, action: ProfileModuleAction) {
  return module.actionLabels?.[action] ?? ACTION_LABELS[action];
}

function sameSet(first: readonly string[], second: readonly string[]) {
  if (first.length !== second.length) return false;
  const left = new Set(first);
  return second.every((value) => left.has(value));
}

/**
 * The permission matrix for one care profile.
 *
 * Rows are the parts of the app, columns are what can be done to them. A box is only drawn
 * where the module genuinely performs that action, so the grid is deliberately ragged: a
 * box the owner can tick that no endpoint honours would be worse than an absent one.
 */
function PermissionMatrix({
  modules,
  selected,
  disabled,
  onChange,
}: {
  modules: ProfileModule[];
  selected: string[];
  disabled: boolean;
  onChange: (next: string[]) => void;
}) {
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggle = (permission: string) => {
    onChange(
      selectedSet.has(permission)
        ? selected.filter((value) => value !== permission)
        : [...selected, permission],
    );
  };

  const toggleRow = (module: ProfileModule) => {
    const keys = module.actions.map((action) => `${module.key}.${action}`);
    const allOn = keys.every((key) => selectedSet.has(key));
    onChange(allOn ? selected.filter((value) => !keys.includes(value)) : Array.from(new Set([...selected, ...keys])));
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-white pb-3 pr-4 text-xs font-semibold uppercase tracking-wide text-[#789087]">
              Area
            </th>
            {ACTION_ORDER.map((action) => (
              <th key={action} scope="col" className="w-24 pb-3 text-center text-xs font-semibold uppercase tracking-wide text-[#789087]">
                {ACTION_LABELS[action]}
              </th>
            ))}
            <th scope="col" className="w-20 pb-3 text-right text-xs font-semibold uppercase tracking-wide text-[#789087]">
              All
            </th>
          </tr>
        </thead>
        <tbody>
          {modules.map((module) => {
            const keys = module.actions.map((action) => `${module.key}.${action}`);
            const allOn = keys.every((key) => selectedSet.has(key));

            return (
              <tr key={module.key} className="border-t border-[#EDF3EF]">
                <th scope="row" className="sticky left-0 z-10 bg-white py-3 pr-4 align-top">
                  <span className="block text-sm font-semibold text-[#1A2E22]">{module.label}</span>
                  <span className="block max-w-xs text-xs leading-5 text-[#789087]">{module.description}</span>
                </th>

                {ACTION_ORDER.map((action) => {
                  if (!module.actions.includes(action)) {
                    return (
                      <td key={action} className="py-3 text-center">
                        <span className="text-[#C9D6CE]" aria-label={`${module.label} cannot be ${action}ed`}>
                          –
                        </span>
                      </td>
                    );
                  }

                  const permission = `${module.key}.${action}`;
                  const checked = selectedSet.has(permission);

                  return (
                    <td key={action} className="py-3 text-center">
                      <label className="inline-flex cursor-pointer flex-col items-center gap-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggle(permission)}
                          className="h-4 w-4 accent-[#0B8738] disabled:cursor-not-allowed"
                        />
                        <span className="sr-only">
                          {actionLabel(module, action)} {module.label}
                        </span>
                        {module.actionLabels?.[action] ? (
                          <span className="max-w-[5.5rem] text-[10px] leading-3 text-[#789087]">
                            {module.actionLabels[action]}
                          </span>
                        ) : null}
                      </label>
                    </td>
                  );
                })}

                <td className="py-3 text-right">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleRow(module)}
                    className="text-xs font-semibold text-[#0B8738] transition hover:text-[#08732F] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {allOn ? 'None' : 'All'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function NewRoleForm({ profileId, onDone }: { profileId: string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createRole, { isLoading }] = useCreateProfileRoleMutation();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    try {
      // Deliberately created with nothing granted: the owner then ticks what this role is
      // for. A new role that silently started with full access would be a trap.
      await createRole({ profileId, name, description: description || undefined, permissions: [] }).unwrap();
      toast.success(`"${name.trim()}" created. Choose what it can do below.`);
      setName('');
      setDescription('');
      onDone();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not create this role.'));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-[#DDE7E1] bg-[#FBFDFC] p-4">
      <div>
        <label htmlFor="new-role-name" className="block text-sm font-semibold text-[#1A2E22]">
          Role name
        </label>
        <input
          id="new-role-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={100}
          placeholder="Weekend carer"
          className="mt-1 w-full rounded-lg border border-[#DDE7E1] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#8DC6A1]"
        />
      </div>
      <div>
        <label htmlFor="new-role-description" className="block text-sm font-semibold text-[#1A2E22]">
          What is it for? <span className="font-normal text-[#789087]">(optional)</span>
        </label>
        <input
          id="new-role-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={500}
          placeholder="Covers Saturdays and Sundays"
          className="mt-1 w-full rounded-lg border border-[#DDE7E1] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#8DC6A1]"
        />
      </div>
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onDone}
          className="inline-flex min-h-10 items-center rounded-lg border border-[#1A2E22] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading || !name.trim()}
          className="inline-flex min-h-10 items-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08732F] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? 'Creating...' : 'Create role'}
        </button>
      </div>
    </form>
  );
}

export function RolesPermissionsPanel({ profileId, profileName }: { profileId: string; profileName: string }) {
  const { data, isLoading, isError, refetch } = useGetProfileRolesQuery(profileId, { skip: !profileId });
  const { data: access } = useGetMyProfileAccessQuery(profileId, { skip: !profileId });
  const [saveRole, saveState] = useSaveProfileRoleMutation();
  const [deleteRole, deleteState] = useDeleteProfileRoleMutation();

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [showNewRole, setShowNewRole] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<ProfileRole | null>(null);

  const roles = data?.roles ?? [];
  const modules = data?.modules ?? [];
  const canEditRoles = access?.isOwner === true || access?.permissions.includes('circle.edit') === true;

  const selectedRole = useMemo(
    () => roles.find((role) => role.slug === selectedSlug) ?? roles.find((role) => role.isEditable) ?? roles[0] ?? null,
    [roles, selectedSlug],
  );

  // The draft follows whichever role is open, and is reset by a save or a reset landing.
  useEffect(() => {
    if (selectedRole) setDraft(selectedRole.permissions);
  }, [selectedRole?.slug, selectedRole?.permissions]);

  const isDirty = selectedRole ? !sameSet(draft, selectedRole.permissions) : false;
  const isReadOnly = !canEditRoles || !selectedRole?.isEditable;

  async function handleSave() {
    if (!selectedRole) return;

    try {
      await saveRole({ profileId, slug: selectedRole.slug, permissions: draft }).unwrap();
      trackEvent('role_permissions_changed', { role: selectedRole.slug });
      toast.success(`${selectedRole.name} updated.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not save this role.'));
    }
  }

  async function handleRemove() {
    if (!pendingRemoval) return;

    try {
      const result = await deleteRole({ profileId, slug: pendingRemoval.slug }).unwrap();
      toast.success(result.message);
      if (!pendingRemoval.isSystem) setSelectedSlug(null);
      setPendingRemoval(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not remove this role.'));
    }
  }

  if (isLoading) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6 text-sm text-[#5C6D5F]">
        Loading roles...
      </section>
    );
  }

  if (isError || !selectedRole) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6">
        <p className="text-sm text-[#5C6D5F]">We could not load the roles for this care profile.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[#0B8738] px-4 text-sm font-semibold text-white transition hover:bg-[#08732F]"
        >
          Try again
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <div className="rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1A2E22]">Roles for {profileName}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#5C6D5F]">
              Each person in this care circle holds one role. Change what a role can do and it applies to everyone on
              it, on this profile only.
            </p>
          </div>

          {canEditRoles ? (
            <button
              type="button"
              onClick={() => setShowNewRole((open) => !open)}
              className="inline-flex min-h-10 shrink-0 items-center rounded-lg border border-[#0B8738] bg-white px-4 text-sm font-semibold text-[#0B8738] transition hover:bg-[#F3F9F5]"
            >
              {showNewRole ? 'Close' : 'New role'}
            </button>
          ) : null}
        </div>

        {showNewRole ? (
          <div className="mt-5">
            <NewRoleForm
              profileId={profileId}
              onDone={() => {
                setShowNewRole(false);
              }}
            />
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          {roles.map((role) => {
            const isSelected = role.slug === selectedRole.slug;
            return (
              <button
                key={role.slug}
                type="button"
                onClick={() => setSelectedSlug(role.slug)}
                aria-pressed={isSelected}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  isSelected
                    ? 'border-[#8DC6A1] bg-[#F3F9F5] text-[#0B6B2E] ring-1 ring-[#8DC6A1]'
                    : 'border-[#DDE7E1] bg-white text-[#1A2E22] hover:border-[#B9D8C3]'
                }`}
              >
                {role.name}
                {role.isCustomised && role.isSystem ? (
                  <span className="ml-2 text-xs font-normal text-[#789087]">edited</span>
                ) : null}
                {!role.isSystem ? <span className="ml-2 text-xs font-normal text-[#789087]">custom</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#1A2E22]">{selectedRole.name}</h3>
            {selectedRole.description ? (
              <p className="mt-1 max-w-2xl text-sm leading-6 text-[#5C6D5F]">{selectedRole.description}</p>
            ) : null}
            <p className="mt-2 text-xs text-[#789087]">
              {draft.length} of{' '}
              {modules.reduce((total, module) => total + module.actions.length, 0)} permissions granted
            </p>
          </div>

          {!selectedRole.isEditable ? (
            <p className="max-w-xs rounded-lg bg-[#F3F9F5] px-3 py-2 text-xs leading-5 text-[#315C42]">
              The owner always has full access. This is deliberate: it is what stops a profile being locked away from
              the person who created it.
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          <PermissionMatrix modules={modules} selected={draft} disabled={isReadOnly} onChange={setDraft} />
        </div>

        {!canEditRoles ? (
          <p className="mt-5 rounded-lg bg-[#FFF8F1] px-3 py-2 text-xs leading-5 text-[#8b4a24]">
            You can see what each role allows, but only the profile owner or an admin on this circle can change it.
          </p>
        ) : null}

        {selectedRole.isEditable && canEditRoles ? (
          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-[#EDF3EF] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-3">
              {selectedRole.isSystem && selectedRole.isCustomised ? (
                <button
                  type="button"
                  onClick={() => setPendingRemoval(selectedRole)}
                  className="inline-flex min-h-10 items-center rounded-lg border border-[#DDE7E1] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7]"
                >
                  Reset to defaults
                </button>
              ) : null}
              {!selectedRole.isSystem ? (
                <button
                  type="button"
                  onClick={() => setPendingRemoval(selectedRole)}
                  className="inline-flex min-h-10 items-center rounded-lg border border-[#C9524A] bg-white px-4 text-sm font-semibold text-[#C9524A] transition hover:bg-[#FDF5F4]"
                >
                  Delete role
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                disabled={!isDirty}
                onClick={() => setDraft(selectedRole.permissions)}
                className="inline-flex min-h-10 items-center rounded-lg border border-[#1A2E22] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Discard changes
              </button>
              <button
                type="button"
                disabled={!isDirty || saveState.isLoading}
                onClick={handleSave}
                className="inline-flex min-h-10 items-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08732F] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saveState.isLoading ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {pendingRemoval ? (
        <ConfirmDialog
          title={pendingRemoval.isSystem ? `Reset ${pendingRemoval.name}?` : `Delete ${pendingRemoval.name}?`}
          body={
            pendingRemoval.isSystem
              ? `${pendingRemoval.name} goes back to the permissions it ships with. Everyone on this role is affected straight away.`
              : `Anyone on ${pendingRemoval.name} keeps their place in the care circle and falls back to their closest built-in role. You can give them a different role afterwards.`
          }
          confirmLabel={pendingRemoval.isSystem ? 'Reset role' : 'Delete role'}
          isPending={deleteState.isLoading}
          onConfirm={handleRemove}
          onCancel={() => setPendingRemoval(null)}
        />
      ) : null}
    </section>
  );
}
