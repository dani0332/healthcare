'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useCancelAdminUserDeletionMutation,
  useDeleteAdminUserMutation,
  useForceAdminSignOutMutation,
  useGetAdminUserAuditQuery,
  useGetAdminUsersQuery,
  useSendAdminPasswordResetMutation,
  useSetAdminUserPlanMutation,
} from '@/store/api/adminApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { AdminUserDetails } from '@/types/admin';
import type { SubscriptionPlanKey } from '@/types/subscription';
import { AdminShell } from './admin-shell';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';

const PLAN_LABELS: Record<string, string> = { essential: 'Essential', solo: 'Solo', duo: 'Duo', family: 'Family' };
const PLAN_COLORS: Record<string, string> = { essential: '#5C6D5F', solo: '#1A5FA0', duo: '#3B6B4E', family: '#C47A3A' };
const PLAN_OPTIONS: ThemedSelectOption<SubscriptionPlanKey>[] = [
  { value: 'essential', label: 'Essential' },
  { value: 'solo', label: 'Solo' },
  { value: 'duo', label: 'Duo' },
  { value: 'family', label: 'Family' },
];

function formatDate(iso: string | null) {
  if (!iso) return 'Never';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso: string | null) {
  if (!iso) return 'Never';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PlanSelector({ user }: { user: AdminUserDetails }) {
  const [plan, setPlan] = useState<SubscriptionPlanKey>(user.plan);
  const [setUserPlan, { isLoading }] = useSetAdminUserPlanMutation();

  const handleChange = async (newPlan: SubscriptionPlanKey) => {
    const previousPlan = plan;
    setPlan(newPlan);
    try {
      await setUserPlan({ userId: user.id, plan: newPlan }).unwrap();
      toast.success('Plan updated.');
    } catch (error) {
      setPlan(previousPlan);
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <div className="flex flex-col gap-1" onClick={(event) => event.stopPropagation()}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ backgroundColor: PLAN_COLORS[plan] ?? '#5C6D5F' }}>
          {PLAN_LABELS[plan] ?? plan}
        </span>
        <ThemedSelect
          ariaLabel={`Plan for ${user.fullName || user.email}`}
          value={plan}
          disabled={isLoading}
          options={PLAN_OPTIONS}
          onChange={(newPlan) => void handleChange(newPlan)}
          className="min-h-[32px] min-w-[7.5rem] rounded-lg border-[#3B6B4E]/35 bg-white px-3 py-1 text-xs text-[#315C42] hover:bg-[#F6FAF7]"
          menuWidth={150}
        />
        {isLoading ? <span className="text-xs text-[#5C6D5F]">Saving...</span> : null}
      </div>
    </div>
  );
}

function UserRow({ user }: { user: AdminUserDetails }) {
  const admin = useAppSelector(selectAdminSession);
  const canDelete = Boolean(admin?.permissions.includes('users.delete'));
  const [expanded, setExpanded] = useState(false);
  const [resetPassword] = useSendAdminPasswordResetMutation();
  const [forceSignOut] = useForceAdminSignOutMutation();
  const [cancelDeletion] = useCancelAdminUserDeletionMutation();
  const [deleteUser] = useDeleteAdminUserMutation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data: audit, isFetching } = useGetAdminUserAuditQuery(user.id, { skip: !expanded });

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <article className={`rounded-2xl border bg-white shadow-sm transition-all ${user.deletionScheduled ? 'border-[#c45c4a]/40' : 'border-[#E8E0D8]'}`}>
      <div className="flex cursor-pointer items-start justify-between gap-3 p-4 text-left" onClick={() => setExpanded((value) => !value)}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{user.fullName || 'No name'}</p>
            {user.deletionScheduled ? <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2 py-0.5 text-xs font-bold text-[#9b4336]">Deletion scheduled</span> : null}
            {!user.emailConfirmed ? <span className="rounded-full border border-[#E8B86D]/40 bg-[#FEF7E8] px-2 py-0.5 text-xs font-bold text-[#9b6a18]">Unconfirmed</span> : null}
            {user.isAdmin ? <span className="rounded-full bg-[#EBF1FB] px-2 py-0.5 text-xs font-bold text-[#1A5FA0]">Admin</span> : null}
          </div>
          <p className="mt-0.5 text-sm text-[#5C6D5F]">{user.email}</p>
          <div className="mt-2">
            <PlanSelector user={user} />
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#8A9A8D]">
            <span>Joined {formatDate(user.createdAt)}</span>
            <span>Last login {formatDate(user.lastSignIn)}</span>
            <span>{user.profileCount} profile{user.profileCount !== 1 ? 's' : ''}</span>
            <span>{user.totalMedications} medications</span>
            <span>{user.totalDocuments} documents</span>
          </div>
        </div>
        <span className={`text-xs text-[#8A9A8D] transition-transform ${expanded ? 'rotate-180' : ''}`}>v</span>
      </div>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] p-4">
          <div className="mb-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2">
              <p className="text-xs text-[#8A9A8D]">User ID</p>
              <p className="mt-1 break-all font-mono text-xs text-[#1A2E22]">{user.id}</p>
            </div>
            <div className="rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2">
              <p className="text-xs text-[#8A9A8D]">Last sign in</p>
              <p className="mt-1 text-xs text-[#1A2E22]">{formatDateTime(user.lastSignIn)}</p>
            </div>
            {user.deletionScheduled && user.deletionDueAt ? (
              <div className="rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 sm:col-span-2">
                <p className="text-xs text-[#9b4336]">Deletion scheduled for {formatDate(user.deletionDueAt)}</p>
              </div>
            ) : null}
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Send password reset email to ${user.email}?`)) {
                  void run(() => resetPassword(user.id).unwrap(), 'Password reset email sent.');
                }
              }}
              className="rounded-full border border-[#3B6B4E] bg-white px-4 py-2 text-xs font-bold text-[#315C42] transition hover:bg-[#EBF4EE]"
            >
              Send password reset
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Force sign out ${user.email}? Their current session will end immediately.`)) {
                  void run(() => forceSignOut(user.id).unwrap(), 'User signed out.');
                }
              }}
              className="rounded-full border border-[#E8B86D]/50 bg-white px-4 py-2 text-xs font-bold text-[#9b6a18] transition hover:bg-[#FEF7E8]"
            >
              Force sign out
            </button>
          </div>

          {user.deletionScheduled ? (
            <div className="mb-4 border-t border-[#E8E0D8] pt-3">
              <p className="mb-2 text-xs font-medium text-[#5C6D5F]">This account is scheduled for deletion</p>
              <button type="button" onClick={() => void run(() => cancelDeletion(user.id).unwrap(), 'Deletion cancelled.')} className="rounded-lg border border-[#3B6B4E] bg-[#EBF4EE] px-3 py-2 text-sm font-medium text-[#2D6A4F] transition-colors hover:bg-[#D4EDDA]">
                Cancel scheduled deletion
              </button>
            </div>
          ) : null}

          {canDelete ? (
            <div className="mb-4 border-t border-[#E8E0D8] pt-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] px-3 py-2 text-left text-sm font-medium text-[#A32D2D] transition-colors hover:bg-[#FEE2E2]"
                >
                  Delete user account
                </button>
              ) : (
                <div className="space-y-2 rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] p-3">
                  <p className="text-sm font-medium text-[#A32D2D]">Permanently delete this account?</p>
                  <p className="text-xs text-[#5C6D5F]">This cannot be undone. All data associated with this user will be permanently removed.</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void run(() => deleteUser(user.id).unwrap(), 'User deleted.')} className="flex-1 rounded-lg bg-[#A32D2D] px-3 py-2 text-sm font-bold text-white">
                      Yes, delete
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(false)} className="flex-1 rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm font-medium text-[#5C6D5F]">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">Recent activity (last 50 events)</p>
          {isFetching ? <p className="text-sm text-[#8A9A8D]">Loading audit log...</p> : null}
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {(audit?.data ?? []).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-xs">
                <span className="font-semibold text-[#1A2E22]">{entry.action.replace(/_/g, ' ')}</span>
                <span className="shrink-0 text-[#8A9A8D]">{new Date(entry.created_at).toLocaleString()}</span>
              </div>
            ))}
            {!isFetching && (audit?.data ?? []).length === 0 ? <p className="text-sm text-[#8A9A8D]">No audit events found.</p> : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function AdminUsersPageClient({ initialFilter = '' }: { initialFilter?: string }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const { data, error, isLoading } = useGetAdminUsersQuery({ search, filter, page: 1, pageSize: 100 });
  const users = data?.users ?? [];

  return (
    <AdminShell requiredPermission="users.read">
      <main className="pb-12 pt-6 sm:pb-16 sm:pt-8">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <Link href="/admin/dashboard" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#315C42] hover:text-[#1A2E22]">
                Back to admin dashboard
              </Link>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c45c4a]">Admin</p>
              <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">User Management</h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">{data?.total ?? 0} total user{(data?.total ?? 0) !== 1 ? 's' : ''}</p>
            </div>
          </div>

          <div className="mb-5">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or email..." className="w-full rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20" />
          </div>

          {filter === 'deletion' ? (
            <div className="mb-4 flex items-center gap-2">
              <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-bold text-[#9b4336]">
                Showing: Pending deletions
              </span>
              <button type="button" onClick={() => setFilter('')} className="text-xs text-[#8A9A8D] transition-colors hover:text-[#1A2E22]">
                Clear filter x
              </button>
            </div>
          ) : null}

          {error ? <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">{getApiErrorMessage(error)}</div> : null}
          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading users...</p> : null}
          {!isLoading && users.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[#8A9A8D]">Showing {users.length} user{users.length !== 1 ? 's' : ''}</p>
              {users.map((user) => <UserRow key={user.id} user={user} />)}
            </div>
          ) : null}
          {!isLoading && users.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
              <p className="text-[#5C6D5F]">{search ? 'No users match your search.' : 'No users found.'}</p>
            </div>
          ) : null}
        </div>
      </main>
    </AdminShell>
  );
}
