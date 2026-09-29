'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useCreateAdminAccountMutation,
  useDeleteAdminAccountMutation,
  useForceSignOutAdminAccountMutation,
  useGetAdminAccountsQuery,
  useGetAdminRolesQuery,
  useResetAdminAccountMfaMutation,
  useResetAdminAccountPasswordMutation,
  useUnlockAdminAccountMutation,
  useUpdateAdminAccountMutation,
} from '@/store/api/adminAccessApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { AdminAccount } from '@/types/admin-access';
import { AdminShell } from './admin-shell';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_CLASS,
  ADMIN_DANGER_SOLID_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminChevron,
} from './admin-ui';

const inputClass = ADMIN_INPUT_CLASS;
const labelClass = ADMIN_LABEL_CLASS;
const chipClass = 'rounded-full px-2.5 py-0.5 text-xs font-medium';

function formatDateTime(iso: string | null) {
  if (!iso) return 'Never';
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Shows a generated credential exactly once. The server only stores a hash, so if this is
 * dismissed without copying, the only way forward is another reset.
 */
function OneTimeSecret({ title, secret, onDismiss }: { title: string; secret: string; onDismiss: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">{title}</h2>
        <p className="mt-1.5 text-sm text-[#5C6D5F]">
          Copy this now and share it over a secure channel. It cannot be shown again.
        </p>
        <p className="mt-4 break-all rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-4 py-3 font-mono text-sm text-[#1A2E22]">
          {secret}
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(secret).then(
                () => toast.success('Copied.'),
                () => toast.error('Could not copy.'),
              );
            }}
            className={`${ADMIN_SECONDARY_BUTTON_CLASS} flex-1`}
          >
            Copy
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className={`${ADMIN_PRIMARY_BUTTON_CLASS} flex-1`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function CreateAdminForm({ onCreated }: { onCreated: (secret: string) => void }) {
  const { data: rolesData } = useGetAdminRolesQuery();
  const [createAdmin, { isLoading }] = useCreateAdminAccountMutation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleIds, setRoleIds] = useState<string[]>([]);

  const roles = rolesData?.roles ?? [];

  const reset = () => {
    setEmail('');
    setFullName('');
    setRoleIds([]);
    setOpen(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      const result = await createAdmin({ email, fullName, roleIds }).unwrap();
      onCreated(result.temporaryPassword);
      toast.success('Admin created.');
      reset();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not create the admin.'));
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={ADMIN_PRIMARY_BUTTON_CLASS}
      >
        New admin
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="w-full rounded-2xl border border-[#E8E0D8] bg-white p-5">
      <h2 className="mb-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Create an admin</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="new-admin-name" className={labelClass}>
            Full name
          </label>
          <input id="new-admin-name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="new-admin-email" className={labelClass}>
            Email
          </label>
          <input id="new-admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className={labelClass}>Roles</legend>
        <div className="flex flex-wrap gap-2">
          {roles.map((role) => {
            const checked = roleIds.includes(role.id);
            return (
              <label
                key={role.id}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  checked ? 'border-[#3B6B4E] bg-[#EBF4EE] text-[#315C42]' : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F6FAF7]'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() =>
                    setRoleIds((current) => (checked ? current.filter((id) => id !== role.id) : [...current, role.id]))
                  }
                />
                {role.name}
              </label>
            );
          })}
        </div>
      </fieldset>

      <p className="mt-4 text-xs text-[#8A9A8D]">
        A temporary password is generated and shown once. The new admin must change it, and enrol in two-factor, on first sign-in.
      </p>

      <div className="mt-5 flex gap-2">
        <button
          type="submit"
          disabled={isLoading || !email || !fullName || roleIds.length === 0}
          className={ADMIN_PRIMARY_BUTTON_CLASS}
        >
          {isLoading ? 'Creating...' : 'Create admin'}
        </button>
        <button type="button" onClick={reset} className={ADMIN_SECONDARY_BUTTON_CLASS}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AdminRow({ account, onSecret }: { account: AdminAccount; onSecret: (title: string, secret: string) => void }) {
  const session = useAppSelector(selectAdminSession);
  const { data: rolesData } = useGetAdminRolesQuery();
  const [updateAdmin] = useUpdateAdminAccountMutation();
  const [deleteAdmin] = useDeleteAdminAccountMutation();
  const [resetPassword] = useResetAdminAccountPasswordMutation();
  const [resetMfa] = useResetAdminAccountMfaMutation();
  const [unlock] = useUnlockAdminAccountMutation();
  const [forceSignOut] = useForceSignOutAdminAccountMutation();

  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isSelf = session?.id === account.id;
  const canManage = Boolean(session?.permissions.includes('admins.write'));
  const canDelete = Boolean(session?.permissions.includes('admins.delete'));
  const canSecure = Boolean(session?.permissions.includes('admins.security'));

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  // Nobody edits their own authority. The server refuses this too — this is the half that
  // explains why, instead of letting the click through to a toast-shaped error.
  const canEditRoles = canManage && !isSelf;

  const toggleRole = async (roleId: string) => {
    const next = account.roles.some((role) => role.id === roleId)
      ? account.roles.filter((role) => role.id !== roleId).map((role) => role.id)
      : [...account.roles.map((role) => role.id), roleId];

    if (next.length === 0) {
      toast.error('An admin must keep at least one role.');
      return;
    }

    await run(() => updateAdmin({ id: account.id, roleIds: next }).unwrap(), 'Roles updated.');
  };

  return (
    <article className={`${ADMIN_CARD_CLASS} transition-colors ${account.isActive ? '' : 'border-[#c45c4a]/40'}`}>
      <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{account.fullName}</p>
            {isSelf ? <span className={`${chipClass} bg-[#F3EEE8] text-[#5C6D5F]`}>You</span> : null}
            {account.isSuperAdmin ? <span className={`${chipClass} bg-[#EBF1FB] text-[#1A5FA0]`}>Super Admin</span> : null}
            {!account.isActive ? <span className={`${chipClass} border border-[#c45c4a]/30 bg-[#fdf4f2] text-[#9b4336]`}>Disabled</span> : null}
            {account.isLockedOut ? <span className={`${chipClass} border border-[#E8B86D]/40 bg-[#FEF7E8] text-[#9b6a18]`}>Locked out</span> : null}
            {!account.mfaEnabled ? <span className={`${chipClass} border border-[#E8B86D]/40 bg-[#FEF7E8] text-[#9b6a18]`}>No 2FA</span> : null}
            {account.mustChangePassword ? <span className={`${chipClass} bg-[#F3EEE8] text-[#5C6D5F]`}>Password pending</span> : null}
          </div>
          <p className="mt-0.5 text-sm text-[#5C6D5F]">{account.email}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#8A9A8D]">
            <span>{account.roles.map((role) => role.name).join(', ') || 'No role'}</span>
            <span>{account.permissions.length} permissions</span>
            <span>Last sign-in {formatDateTime(account.lastLoginAt)}</span>
          </div>
        </div>
        <AdminChevron expanded={expanded} />
      </button>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">Roles</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {(rolesData?.roles ?? []).map((role) => {
              const assigned = account.roles.some((assignedRole) => assignedRole.id === role.id);
              return (
                <button
                  key={role.id}
                  type="button"
                  disabled={!canEditRoles}
                  title={isSelf ? 'You cannot change your own roles.' : undefined}
                  onClick={() => void toggleRole(role.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    assigned ? 'border-[#3B6B4E] bg-[#EBF4EE] text-[#315C42]' : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F6FAF7]'
                  }`}
                >
                  {role.name}
                </button>
              );
            })}
          </div>
          <p className="mb-5 text-xs text-[#8A9A8D]">
            {isSelf
              ? 'You cannot change your own roles. Another Super Admin can do it for you — this is what stops an admin accidentally removing their own access.'
              : 'Role changes apply on this admin’s next action. They stay signed in.'}
          </p>

          <div className="mb-4 flex flex-wrap gap-2">
            {canManage ? (
              <button
                type="button"
                disabled={isSelf}
                title={isSelf ? 'You cannot disable your own account.' : undefined}
                onClick={() => void run(() => updateAdmin({ id: account.id, isActive: !account.isActive }).unwrap(), account.isActive ? 'Admin disabled.' : 'Admin enabled.')}
                className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs disabled:cursor-not-allowed`}
              >
                {account.isActive ? 'Disable account' : 'Enable account'}
              </button>
            ) : null}

            {canSecure ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Reset the password for ${account.email}?`)) {
                      void resetPassword(account.id)
                        .unwrap()
                        .then((result) => onSecret('Temporary password', result.temporaryPassword))
                        .catch((error) => toast.error(getApiErrorMessage(error)));
                    }
                  }}
                  className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
                >
                  Reset password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Reset two-factor for ${account.email}? They will re-enrol on next sign-in.`)) {
                      void run(() => resetMfa(account.id).unwrap(), 'Two-factor reset.');
                    }
                  }}
                  className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
                >
                  Reset 2FA
                </button>
                <button
                  type="button"
                  onClick={() => void run(() => forceSignOut(account.id).unwrap(), 'Sessions ended.')}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E8B86D]/50 bg-white px-4 py-2 text-xs font-medium text-[#9b6a18] transition hover:bg-[#FEF7E8] focus:outline-none focus:ring-2 focus:ring-[#E8B86D]/25"
                >
                  Force sign out
                </button>
                {account.isLockedOut ? (
                  <button
                    type="button"
                    onClick={() => void run(() => unlock(account.id).unwrap(), 'Account unlocked.')}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E8B86D]/50 bg-white px-4 py-2 text-xs font-medium text-[#9b6a18] transition hover:bg-[#FEF7E8] focus:outline-none focus:ring-2 focus:ring-[#E8B86D]/25"
                  >
                    Unlock
                  </button>
                ) : null}
              </>
            ) : null}
          </div>

          {canDelete && !isSelf ? (
            <div className="border-t border-[#E8E0D8] pt-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] px-3 py-2 text-left text-sm font-medium text-[#A32D2D] transition hover:bg-[#FEE2E2]"
                >
                  Delete this admin account
                </button>
              ) : (
                <div className="space-y-2 rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] p-3">
                  <p className="text-sm font-medium text-[#A32D2D]">Delete {account.email}?</p>
                  <p className="text-xs text-[#5C6D5F]">
                    Their sessions end immediately. The audit trail of what they did is kept.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void run(() => deleteAdmin(account.id).unwrap(), 'Admin deleted.')}
                      className={`${ADMIN_DANGER_SOLID_BUTTON_CLASS} flex-1`}
                    >
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className={`${ADMIN_SECONDARY_BUTTON_CLASS} flex-1`}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function AdminAccountsPageClient() {
  const [search, setSearch] = useState('');
  const [secret, setSecret] = useState<{ title: string; value: string } | null>(null);
  const { data, error, isLoading } = useGetAdminAccountsQuery({ search, page: 1, pageSize: 100 });
  const session = useAppSelector(selectAdminSession);

  const admins = data?.admins ?? [];

  return (
    <AdminShell requiredPermission="admins.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Admin accounts
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">
                {data?.total ?? 0} admin{(data?.total ?? 0) === 1 ? '' : 's'}. Roles decide what each one can reach.
              </p>
            </div>
            {session?.permissions.includes('admins.write') ? <CreateAdminForm onCreated={(value) => setSecret({ title: 'Temporary password', value })} /> : null}
          </div>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email..."
            className={`${inputClass} mb-5`}
          />

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading admins...</p> : null}

          <div className="space-y-3">
            {admins.map((account) => (
              <AdminRow key={account.id} account={account} onSecret={(title, value) => setSecret({ title, value })} />
            ))}
          </div>

          {!isLoading && admins.length === 0 ? (
            <div className={`${ADMIN_CARD_CLASS} px-6 py-12 text-center`}>
              <p className="text-[#5C6D5F]">{search ? 'No admins match your search.' : 'No admin accounts yet.'}</p>
            </div>
          ) : null}
        </div>
      </main>

      {secret ? <OneTimeSecret title={secret.title} secret={secret.value} onDismiss={() => setSecret(null)} /> : null}
    </AdminShell>
  );
}
