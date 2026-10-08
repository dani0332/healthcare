'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useSearchParams } from 'next/navigation';
import { EmptyCircle } from '@/components/empty-states/empty-circle';
import { profileRoutes } from '@/lib/routes';
import {
  useDeleteCircleMemberMutation,
  useGetCircleMembersQuery,
  useResendCircleInviteMutation,
  useUpdateCircleMemberMutation,
} from '@/store/api/circleApi';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { CircleMemberRole } from '@/types/circle';
import { InviteForm } from './invite-form';

const ROLE_OPTIONS: { value: CircleMemberRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'editor', label: 'Editor' },
  { value: 'caregiver', label: 'Caregiver' },
  { value: 'viewer', label: 'Viewer' },
];

function roleBadgeClass(role: string | null) {
  const normalizedRole = (role ?? '').toLowerCase();
  if (normalizedRole === 'caregiver') return 'border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8b4a24]';
  if (normalizedRole === 'admin' || normalizedRole === 'editor' || normalizedRole === 'viewer') {
    return 'border-[#C9DED0] bg-[#F3F8F4] text-[#315C42]';
  }
  return 'border-[#DCE4DE] bg-white text-[#5C6D5F]';
}

function statusBadgeClass(status: string | null) {
  const normalizedStatus = (status ?? '').toLowerCase();
  if (normalizedStatus === 'pending') return 'border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8b4a24]';
  if (normalizedStatus === 'active') return 'border-[#B8D9C2] bg-[#EBF4EE] text-[#2d6a4f]';
  return 'border-[#DCE4DE] bg-white text-[#5C6D5F]';
}

function roleLabel(role: string | null) {
  return ROLE_OPTIONS.find((option) => option.value === role)?.label ?? 'Select role';
}

function statusLabel(status: string | null) {
  if (!status) return 'Status';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function CirclePageClient() {
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectAuthUser);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();
  const [resendInvite, resendState] = useResendCircleInviteMutation();
  const [updateMember, updateState] = useUpdateCircleMemberMutation();
  const [deleteMember, deleteState] = useDeleteCircleMemberMutation();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [openRoleMenuId, setOpenRoleMenuId] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const queryProfileId = searchParams.get('profileId');
  const isOnboarding = searchParams.get('onboarding') === 'true';

  useEffect(() => {
    if (!profiles.length) {
      return;
    }

    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId) && queryProfileId !== activeProfileId) {
      dispatch(setActiveProfileId(queryProfileId));
      return;
    }

    if (!activeProfileId && profiles[0]) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () =>
      profiles.find((profile) => profile.id === activeProfileId) ??
      profiles.find((profile) => profile.id === queryProfileId) ??
      profiles[0] ??
      null,
    [activeProfileId, profiles, queryProfileId],
  );

  const { data: members = [], isFetching, isError } = useGetCircleMembersQuery(activeProfile?.id ?? '', {
    skip: !activeProfile?.id,
  });

  const elderName = activeProfile?.fullName?.trim() || 'This profile';
  const canManage = Boolean(
    activeProfile &&
      authUser &&
      (activeProfile.ownerId === authUser.id ||
        members.some(
          (member) =>
            member.userId === authUser.id &&
            member.role === 'admin' &&
            member.status === 'active' &&
            member.inviteAccepted,
        )),
  );

  async function handleResendInvite(memberId: string, profileId: string) {
    setOpenActionMenuId(null);

    try {
      await resendInvite({ memberId, profileId }).unwrap();
      toast.success('Invitation sent again. The new link is valid for 48 hours.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not resend this invitation.'));
    }
  }

  async function handleRoleChange(memberId: string, profileId: string, role: CircleMemberRole) {
    setOpenRoleMenuId(null);

    try {
      await updateMember({ memberId, profileId, data: { role } }).unwrap();
      toast.success('Member role updated.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update this member role.'));
    }
  }

  async function handleRemoveMember(memberId: string, profileId: string, memberName: string) {
    setOpenActionMenuId(null);

    if (!window.confirm(`Remove ${memberName} from this care circle?`)) return;

    try {
      await deleteMember({ memberId, profileId }).unwrap();
      toast.success('Care circle member removed.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not remove this care circle member.'));
    }
  }

  if (isProfilesLoading) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6 text-sm text-[#5C6D5F]">
        Loading profiles...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">
          No profile selected yet
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
          Create a care profile first so you can invite family members and helpers to the right person.
        </p>
        <Link
          href={profileRoutes.create}
          className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-[#20362C] sm:text-[36px]">
          {elderName}&apos;s Care circle
        </h1>
        <p className="text-sm leading-7 text-[#5c6d5f]">
          Invite family or helpers, assign roles, and keep everyone on the same page.
        </p>

        {isOnboarding ? (
          <div className="mt-6 rounded-[14px] border border-[#DCE8E0] bg-[#F1F8F3] px-5 py-4">
            <p className="text-sm font-semibold text-[#20362C]">Let&apos;s build your care circle</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said family coordination was your biggest concern. Invite the people helping with care so everyone
              stays on the same page without the constant group texts.
            </p>
          </div>
        ) : null}

      </header>

      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6">
        <div className="mb-7 h-1 w-16 rounded-full bg-[#108135]" aria-hidden />

        <h3 className="text-lg font-semibold text-[#1a2e22]">Members</h3>
        {isError ? (
          <p className="mt-4 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
            We could not load the care circle for this profile. Try refreshing the page.
          </p>
        ) : isFetching ? (
          <p className="mt-4 text-sm text-[#5c6d5f]">Loading care circle...</p>
        ) : members.length === 0 ? (
          <EmptyCircle />
        ) : (
          <ul className="mt-4 space-y-3">
            {members.map((member) => (
              <li
                key={member.id}
                className="rounded-[12px] border border-[#E1EAE5] bg-[#FBFCFB] px-4 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-medium text-[#1a2e22]">{member.fullName?.trim() || 'Name not set'}</p>
                    <p className="mt-0.5 text-sm text-[#5c6d5f]">{member.email?.trim() || '-'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canManage ? (
                      <div
                        className="relative"
                        onBlur={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget)) {
                            setOpenRoleMenuId(null);
                          }
                        }}
                      >
                        <button
                          type="button"
                          aria-label={`Role for ${member.fullName}`}
                          aria-haspopup="listbox"
                          aria-expanded={openRoleMenuId === member.id}
                          disabled={updateState.isLoading}
                          onClick={() => {
                            setOpenActionMenuId(null);
                            setOpenRoleMenuId((current) => (current === member.id ? null : member.id));
                          }}
                          className={[
                            'inline-flex min-h-[38px] min-w-[9rem] items-center justify-between gap-3 rounded-lg border px-4 py-1.5 text-sm font-semibold capitalize transition focus:outline-none focus:ring-2 focus:ring-[#108135]/20 disabled:cursor-not-allowed disabled:opacity-60',
                            roleBadgeClass(member.role),
                          ].join(' ')}
                        >
                          <span>{roleLabel(member.role)}</span>
                          <span
                            aria-hidden="true"
                            className={[
                              'h-1.5 w-1.5 shrink-0 border-b border-r border-current transition-transform',
                              openRoleMenuId === member.id ? 'rotate-[225deg]' : 'rotate-45',
                            ].join(' ')}
                          />
                        </button>
                        {openRoleMenuId === member.id ? (
                          <div
                            role="listbox"
                            aria-label={`Choose role for ${member.fullName}`}
                            className="absolute right-0 top-[calc(100%+0.45rem)] z-30 w-full min-w-[9rem] overflow-hidden rounded-[10px] border border-[#E1EAE5] bg-white py-1.5 shadow-[0_12px_28px_rgba(26,46,34,0.12)]"
                          >
                            {ROLE_OPTIONS.map((option) => {
                              const isSelected = option.value === member.role;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => void handleRoleChange(member.id, member.profileId, option.value)}
                                  className={[
                                    'flex w-full items-center px-4 py-2.5 text-left text-sm font-semibold transition',
                                    isSelected
                                      ? 'bg-[#EBF4EE] text-[#1f5138]'
                                      : 'text-[#315C42] hover:bg-[#F6FAF7]',
                                  ].join(' ')}
                                >
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <span
                        className={`rounded-full border px-4 py-1.5 text-sm font-semibold capitalize ${roleBadgeClass(member.role)}`}
                      >
                        {roleLabel(member.role)}
                      </span>
                    )}
                    {canManage ? (
                      <div
                        className="relative"
                        onBlur={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget)) {
                            setOpenActionMenuId(null);
                          }
                        }}
                      >
                        <button
                          type="button"
                          aria-label={`Actions for ${member.fullName}`}
                          aria-haspopup="menu"
                          aria-expanded={openActionMenuId === member.id}
                          disabled={resendState.isLoading || deleteState.isLoading}
                          onClick={() => {
                            setOpenRoleMenuId(null);
                            setOpenActionMenuId((current) => (current === member.id ? null : member.id));
                          }}
                          className={[
                            'inline-flex min-h-[38px] min-w-[9rem] items-center justify-between gap-3 rounded-lg border px-4 py-1.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#108135]/20 disabled:cursor-not-allowed disabled:opacity-60',
                            statusBadgeClass(member.status),
                          ].join(' ')}
                        >
                          <span>{statusLabel(member.status)}</span>
                          <span
                            aria-hidden="true"
                            className={[
                              'h-1.5 w-1.5 shrink-0 border-b border-r border-current transition-transform',
                              openActionMenuId === member.id ? 'rotate-[225deg]' : 'rotate-45',
                            ].join(' ')}
                          />
                        </button>
                        {openActionMenuId === member.id ? (
                          <div
                            role="menu"
                            aria-label={`Member actions for ${member.fullName}`}
                            className="absolute right-0 top-[calc(100%+0.45rem)] z-30 w-full min-w-[11rem] overflow-hidden rounded-[10px] border border-[#E1EAE5] bg-white py-1.5 shadow-[0_12px_28px_rgba(26,46,34,0.12)]"
                          >
                            <div className="px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">
                              Status
                            </div>
                            <div
                              className={[
                                'mx-2 mb-1 rounded-xl border px-3 py-2 text-sm font-semibold',
                                statusBadgeClass(member.status),
                              ].join(' ')}
                            >
                              {statusLabel(member.status)}
                            </div>
                            {member.status === 'pending' ? (
                              <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(event) => event.preventDefault()}
                                disabled={resendState.isLoading}
                                onClick={() => void handleResendInvite(member.id, member.profileId)}
                                className="flex w-full items-center px-4 py-2.5 text-left text-sm font-semibold text-[#315C42] transition hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Resend invite
                              </button>
                            ) : null}
                            <button
                              type="button"
                              role="menuitem"
                              onMouseDown={(event) => event.preventDefault()}
                              disabled={deleteState.isLoading}
                              onClick={() => void handleRemoveMember(member.id, member.profileId, member.fullName)}
                              className="flex w-full items-center px-4 py-2.5 text-left text-sm font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              Remove
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <span
                        className={`inline-flex min-h-[38px] items-center rounded-lg border px-4 py-1.5 text-sm font-semibold capitalize ${statusBadgeClass(member.status)}`}
                      >
                        {statusLabel(member.status)}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {activeProfile && canManage ? (
          <div className="mt-10 border-t border-[#DCE8E0] pt-8">
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#108135] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
            >
              Invite member
            </button>
          </div>
        ) : null}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
              <Link href="/dashboard" className="font-medium text-[#315C42] underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        </p>
      </section>

      {activeProfile && canManage && inviteOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-circle-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setInviteOpen(false);
          }}
        >
          <div className="max-h-full w-full max-w-xl overflow-y-auto rounded-[14px] border border-[#E1EAE5] bg-white p-6 shadow-[0_18px_50px_rgba(26,46,34,0.18)] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="invite-circle-title" className="font-display text-2xl text-[#1A2E22]">Invite care circle member</h2>
                <p className="mt-1 text-sm text-[#5C6D5F]">
                  Send an invite to any trusted email. New users can create an account from the invite link.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close invitation dialog"
                onClick={() => setInviteOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE8E0] p-0 text-[#5C6D5F] transition hover:bg-[#F3F8F4]"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M6 6 18 18M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="mt-6">
              <InviteForm profileId={activeProfile.id} onSuccess={() => setInviteOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
