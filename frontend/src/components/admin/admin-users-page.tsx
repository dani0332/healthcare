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
import { selectAuthUser } from '@/store/slices/authSlice';
import type { AdminUserDetails } from '@/types/admin';
import type { SubscriptionPlanKey } from '@/types/subscription';
import { AdminGate } from './admin-dashboard';

const PLAN_LABELS: Record<string, string> = { essential: 'Essential', solo: 'Solo', duo: 'Duo', family: 'Family' };
const PLAN_COLORS: Record<string, string> = { essential: '#5C6D5F', solo: '#1A5FA0', duo: '#7BAE8A', family: '#C47A3A' };

function formatDate(iso: string | null) {
  if (!iso) return 'Never';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function UserRow({ user }: { user: AdminUserDetails }) {
  const currentUser = useAppSelector(selectAuthUser);
  const [expanded, setExpanded] = useState(false);
  const [setPlan] = useSetAdminUserPlanMutation();
  const [resetPassword] = useSendAdminPasswordResetMutation();
  const [forceSignOut] = useForceAdminSignOutMutation();
  const [cancelDeletion] = useCancelAdminUserDeletionMutation();
  const [deleteUser] = useDeleteAdminUserMutation();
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
    <article className={`rounded-lg border bg-white shadow-sm ${user.deletionScheduled ? 'border-[#c45c4a]/40' : 'border-[#E8E0D8]'}`}>
      <button type="button" className="flex w-full items-start justify-between gap-3 p-4 text-left" onClick={() => setExpanded((value) => !value)}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-[#1A2E22]">{user.fullName || 'No name'}</p>
            {user.deletionScheduled ? <span className="rounded-full bg-[#fdf4f2] px-2 py-0.5 text-xs font-bold text-[#9b4336]">Deletion scheduled</span> : null}
            {!user.emailConfirmed ? <span className="rounded-full bg-[#FEF7E8] px-2 py-0.5 text-xs font-bold text-[#9b6a18]">Unconfirmed</span> : null}
            {user.isAdmin ? <span className="rounded-full bg-[#EBF1FB] px-2 py-0.5 text-xs font-bold text-[#1A5FA0]">Admin</span> : null}
          </div>
          <p className="mt-1 text-sm text-[#5C6D5F]">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#8A9A8D]">
            <span>Joined {formatDate(user.createdAt)}</span>
            <span>Last login {formatDate(user.lastSignIn)}</span>
            <span>{user.profileCount} profiles</span>
            <span>{user.totalMedications} medications</span>
            <span>{user.totalDocuments} documents</span>
          </div>
        </div>
        <span className="text-xs text-[#8A9A8D]">{expanded ? 'Hide' : 'View'}</span>
      </button>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] p-4">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={{ backgroundColor: PLAN_COLORS[user.plan] ?? '#5C6D5F' }}>
              {PLAN_LABELS[user.plan] ?? user.plan}
            </span>
            <select
              value={user.plan}
              onChange={(event) => void run(() => setPlan({ userId: user.id, plan: event.target.value as SubscriptionPlanKey }).unwrap(), 'Plan updated.')}
              className="rounded-lg border border-[#E8E0D8] bg-white px-2 py-1 text-xs text-[#1A2E22]"
            >
              <option value="essential">Essential</option>
              <option value="solo">Solo</option>
              <option value="duo">Duo</option>
              <option value="family">Family</option>
            </select>
          </div>

          <div className="mb-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2">
              <p className="text-xs text-[#8A9A8D]">User ID</p>
              <p className="mt-1 break-all font-mono text-xs text-[#1A2E22]">{user.id}</p>
            </div>
            <div className="rounded-lg border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2">
              <p className="text-xs text-[#8A9A8D]">Deletion due</p>
              <p className="mt-1 text-xs text-[#1A2E22]">{formatDate(user.deletionDueAt)}</p>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => void run(() => resetPassword(user.id).unwrap(), 'Password reset email sent.')} className="rounded-full border border-[#7BAE8A] px-4 py-2 text-xs font-bold text-[#45785A]">
              Send password reset
            </button>
            <button type="button" onClick={() => void run(() => forceSignOut(user.id).unwrap(), 'User signed out.')} className="rounded-full border border-[#E8B86D] px-4 py-2 text-xs font-bold text-[#9b6a18]">
              Force sign out
            </button>
            {user.deletionScheduled ? (
              <button type="button" onClick={() => void run(() => cancelDeletion(user.id).unwrap(), 'Deletion cancelled.')} className="rounded-full border border-[#7BAE8A] px-4 py-2 text-xs font-bold text-[#2D6A4F]">
                Cancel scheduled deletion
              </button>
            ) : null}
            {user.id !== currentUser?.id ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Permanently delete ${user.email}?`)) void run(() => deleteUser(user.id).unwrap(), 'User deleted.');
                }}
                className="rounded-full border border-[#A32D2D] px-4 py-2 text-xs font-bold text-[#A32D2D]"
              >
                Delete user account
              </button>
            ) : null}
          </div>

          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">Recent activity</p>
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
    <AdminGate>
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <Link href="/admin/dashboard" className="text-sm font-semibold text-[#45785A]">Back to admin dashboard</Link>
          <h1 className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">User Management</h1>
          <p className="mt-1 text-sm text-[#5C6D5F]">{data?.total ?? 0} total users</p>

          <div className="my-5 flex flex-col gap-3 sm:flex-row">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or email..." className="min-w-0 flex-1 rounded-lg border border-[#E8E0D8] bg-white px-4 py-3 text-sm outline-none" />
            {filter === 'deletion' ? <button type="button" onClick={() => setFilter('')} className="rounded-lg border border-[#E8E0D8] bg-white px-4 py-3 text-sm font-semibold">Clear deletion filter</button> : null}
          </div>

          {error ? <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">{getApiErrorMessage(error)}</div> : null}
          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading users...</p> : null}
          <div className="space-y-3">{users.map((user) => <UserRow key={user.id} user={user} />)}</div>
          {!isLoading && users.length === 0 ? <div className="rounded-lg border border-[#E8E0D8] bg-white p-8 text-center text-sm text-[#5C6D5F]">No users found.</div> : null}
        </div>
      </main>
    </AdminGate>
  );
}
