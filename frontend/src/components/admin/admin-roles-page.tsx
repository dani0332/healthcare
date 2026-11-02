'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useCreateAdminRoleMutation,
  useDeleteAdminRoleMutation,
  useGetAdminPermissionCatalogQuery,
  useGetAdminRolesQuery,
  useUpdateAdminRoleMutation,
} from '@/store/api/adminAccessApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { AdminPermissionGroup, AdminRole } from '@/types/admin-access';
import { AdminShell } from './admin-shell';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_CLASS,
  ADMIN_DANGER_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
} from './admin-ui';

const inputClass = ADMIN_INPUT_CLASS;
const labelClass = ADMIN_LABEL_CLASS;

/**
 * The permission picker. Grouped exactly as the server groups them, so the console and the
 * backend catalog stay legible against each other.
 */
function PermissionPicker({
  groups,
  selected,
  disabled,
  onChange,
}: {
  groups: AdminPermissionGroup[];
  selected: string[];
  disabled: boolean;
  onChange: (next: string[]) => void;
}) {
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggle = (key: string) => {
    onChange(selectedSet.has(key) ? selected.filter((permission) => permission !== key) : [...selected, key]);
  };

  const toggleGroup = (group: AdminPermissionGroup) => {
    const keys = group.permissions.map((permission) => permission.key);
    const allSelected = keys.every((key) => selectedSet.has(key));
    onChange(allSelected ? selected.filter((permission) => !keys.includes(permission)) : Array.from(new Set([...selected, ...keys])));
  };

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const keys = group.permissions.map((permission) => permission.key);
        const selectedCount = keys.filter((key) => selectedSet.has(key)).length;

        return (
          <fieldset key={group.key} className="rounded-xl border border-[#DDE7E1] bg-[#FBFAF8] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <legend className="text-sm font-bold text-[#1A2E22]">
                {group.label}{' '}
                <span className="font-normal text-[#8A9A8D]">
                  ({selectedCount}/{keys.length})
                </span>
              </legend>
              <button
                type="button"
                disabled={disabled}
                onClick={() => toggleGroup(group)}
                className="text-xs font-semibold text-[#315C42] transition hover:text-[#1A2E22] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {selectedCount === keys.length ? 'Clear all' : 'Select all'}
              </button>
            </div>

            <div className="space-y-2">
              {group.permissions.map((permission) => (
                <label
                  key={permission.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 transition ${
                    selectedSet.has(permission.key) ? 'border-[#3B6B4E]/40 bg-[#EBF4EE]' : 'border-transparent bg-white'
                  } ${disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-[#DDE7E1]'}`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={selectedSet.has(permission.key)}
                    onChange={() => toggle(permission.key)}
                    className="mt-0.5 h-4 w-4 accent-[#3B6B4E]"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[#1A2E22]">{permission.label}</span>
                    <span className="block text-xs text-[#5C6D5F]">{permission.description}</span>
                    <code className="mt-0.5 block font-mono text-[10px] text-[#8A9A8D]">{permission.key}</code>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

function RoleEditor({
  role,
  groups,
  onClose,
}: {
  role: AdminRole | null;
  groups: AdminPermissionGroup[];
  onClose: () => void;
}) {
  const session = useAppSelector(selectAdminSession);
  const [createRole, createState] = useCreateAdminRoleMutation();
  const [updateRole, updateState] = useUpdateAdminRoleMutation();

  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [permissions, setPermissions] = useState<string[]>(role?.permissions ?? []);

  // Super Admin is frozen server-side; reflecting that here avoids offering an edit that
  // would only come back as a 403.
  const locked = Boolean(role && !role.isEditable);

  // You hold this role, so changing what it grants would change your own access mid-session —
  // including, at worst, removing your own `roles.write` and locking yourself out of RBAC.
  // Refused server-side in `AdminRolesService.update`; shown here so the reason is visible
  // before the click. Renaming stays available, which is why this is separate from `locked`.
  const holdsThisRole = Boolean(role && session?.roles.some((assigned) => assigned.id === role.id));
  const permissionsLocked = locked || holdsThisRole;
  const isSaving = createState.isLoading || updateState.isLoading;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      if (role) {
        await updateRole({
          id: role.id,
          name,
          description,
          // Omitted when frozen: sending an unchanged permission list still trips the
          // server-side guard, which would block an otherwise valid rename.
          ...(permissionsLocked ? {} : { permissions }),
        }).unwrap();
        toast.success('Role updated.');
      } else {
        await createRole({ name, description, permissions }).unwrap();
        toast.success('Role created.');
      }
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save the role.'));
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[#DDE7E1] bg-white p-5">
      <h2 className="mb-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">
        {role ? `Edit ${role.name}` : 'Create a role'}
      </h2>

      {locked ? (
        <p className="mb-4 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-3 text-sm text-[#9b6a18]">
          The Super Admin role always holds every permission and cannot be edited. This guarantees there is always a way back
          into role management.
        </p>
      ) : null}

      {holdsThisRole && !locked ? (
        <p className="mb-4 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-3 text-sm text-[#9b6a18]">
          You hold this role, so its permissions are read-only for you — otherwise you could remove your own access while
          using it. You can still rename it. Ask another admin to change what it grants.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="role-name" className={labelClass}>
            Role name
          </label>
          <input id="role-name" value={name} onChange={(event) => setName(event.target.value)} disabled={locked} className={inputClass} />
        </div>
        <div>
          <label htmlFor="role-description" className={labelClass}>
            Description
          </label>
          <input
            id="role-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={locked}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-5">
        <p className={labelClass}>Permissions ({permissions.length})</p>
        <PermissionPicker groups={groups} selected={permissions} disabled={permissionsLocked} onChange={setPermissions} />
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="submit"
          disabled={locked || isSaving || !name.trim()}
          className={ADMIN_PRIMARY_BUTTON_CLASS}
        >
          {isSaving ? 'Saving...' : role ? 'Save changes' : 'Create role'}
        </button>
        <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON_CLASS}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function AdminRolesPageClient() {
  const session = useAppSelector(selectAdminSession);
  const { data: rolesData, error, isLoading } = useGetAdminRolesQuery();
  const { data: catalog } = useGetAdminPermissionCatalogQuery();
  const [deleteRole] = useDeleteAdminRoleMutation();

  const [editing, setEditing] = useState<AdminRole | null>(null);
  const [creating, setCreating] = useState(false);

  const roles = rolesData?.roles ?? [];
  const groups = catalog?.groups ?? [];
  const canWrite = Boolean(session?.permissions.includes('roles.write'));
  const canDelete = Boolean(session?.permissions.includes('roles.delete'));

  return (
    <AdminShell requiredPermission="roles.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Roles and permissions
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">
                Roles are yours to shape. The permissions they can grant are fixed by the application.
              </p>
            </div>
            {canWrite && !creating && !editing ? (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className={ADMIN_PRIMARY_BUTTON_CLASS}
              >
                New role
              </button>
            ) : null}
          </div>

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {creating || editing ? (
            <div className="mb-6">
              <RoleEditor
                role={editing}
                groups={groups}
                onClose={() => {
                  setCreating(false);
                  setEditing(null);
                }}
              />
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading roles...</p> : null}

          <div className="space-y-3">
            {roles.map((role) => (
              <article key={role.id} className={`${ADMIN_CARD_CLASS} p-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-[#1A2E22]">{role.name}</p>
                      {role.isSystem ? (
                        <span className="rounded-full bg-[#F5F8F6] px-2.5 py-0.5 text-xs font-bold text-[#5C6D5F]">Built-in</span>
                      ) : null}
                      {!role.isEditable ? (
                        <span className="rounded-full bg-[#EBF1FB] px-2.5 py-0.5 text-xs font-bold text-[#1A5FA0]">Locked</span>
                      ) : null}
                    </div>
                    {role.description ? <p className="mt-1 text-sm text-[#5C6D5F]">{role.description}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#8A9A8D]">
                      <span>{role.permissions.length} permissions</span>
                      <span>
                        {role.assignedAdminCount} admin{role.assignedAdminCount === 1 ? '' : 's'}
                      </span>
                      <code className="font-mono">{role.slug}</code>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCreating(false);
                          setEditing(role);
                        }}
                        className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
                      >
                        {role.isEditable ? 'Edit' : 'View'}
                      </button>
                    ) : null}
                    {canDelete && !role.isSystem ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete the role "${role.name}"?`)) {
                            void deleteRole(role.id)
                              .unwrap()
                              .then(() => toast.success('Role deleted.'))
                              .catch((deleteError) => toast.error(getApiErrorMessage(deleteError)));
                          }
                        }}
                        className={`${ADMIN_DANGER_BUTTON_CLASS} text-xs`}
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </main>
    </AdminShell>
  );
}
