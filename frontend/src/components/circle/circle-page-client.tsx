'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useRouter, useSearchParams } from 'next/navigation';
import { EmptyCircle } from '@/components/empty-states/empty-circle';
import { circleRoutes, profileRoutes } from '@/lib/routes';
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
  if (normalizedRole === 'admin') return 'border-[#315C42]/40 bg-[#315C42]/15 text-[#2d4a38]';
  if (normalizedRole === 'editor') return 'border-[#3B6B4E]/50 bg-[#3B6B4E]/15 text-[#2d5c3d]';
  if (normalizedRole === 'caregiver') return 'border-[#F2A97E]/50 bg-[#F2A97E]/15 text-[#8b4a24]';
  if (normalizedRole === 'viewer') return 'border-slate-300 bg-slate-100 text-slate-700';
  return 'border-[#3B6B4E]/30 bg-[#3B6B4E]/10 text-[#2d4a38]';
}

function statusBadgeClass(status: string | null) {
  const normalizedStatus = (status ?? '').toLowerCase();
  if (normalizedStatus === 'pending') return 'border-[#F2A97E]/55 bg-[#F2A97E]/18 text-[#8b4a24]';
  if (normalizedStatus === 'active') return 'border-[#3B6B4E]/55 bg-[#3B6B4E]/20 text-[#2d5c3d]';
  return 'border-slate-300 bg-slate-100 text-slate-600';
}

function roleLabel(role: string | null) {
  return ROLE_OPTIONS.find((option) => option.value === role)?.label ?? 'Select role';
}

function statusLabel(status: string | null) {
  if (!status) return 'Status';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function CirclePageClient() {
  const router = useRouter();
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

  function handleSelectProfile(profileId: string) {
    dispatch(setActiveProfileId(profileId));
    router.replace(`${circleRoutes.list}?profileId=${encodeURIComponent(profileId)}`, { scroll: false });
  }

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
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading profiles...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">
          No profile selected yet
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
          Create a care profile first so you can invite family members and helpers to the right person.
        </p>
        <Link
          href={profileRoutes.create}
          className="mt-5 inline-flex rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
        <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          {elderName}&apos;s Care circle
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Invite family or helpers, assign roles, and keep everyone on the same page.
        </p>

        {isOnboarding ? (
          <div className="mt-6 rounded-2xl border border-[#EBF1FB] bg-[#EBF1FB] px-5 py-4">
            <p className="text-sm font-semibold text-[#1A2E22]">Let&apos;s build your care circle</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said family coordination was your biggest concern. Invite the people helping with care so everyone
              stays on the same page without the constant group texts.
            </p>
          </div>
        ) : null}

        {profiles.length > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfile?.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile.id)}
                  className={[
                    'rounded-full border px-4 py-2 text-sm font-semibold transition',
                    isActive
                      ? 'border-[#3B6B4E] bg-[#EBF4EE] text-[#2d6a4f]'
                      : 'border-[#e8e0d8] bg-white text-[#5c6d5f] hover:bg-[#faf7f3]',
                  ].join(' ')}
                >
                  {profile.fullName}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      <section className="rounded-[1.75rem] border border-[#3B6B4E]/25 bg-linear-to-br from-white to-[#3B6B4E]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />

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
                className="rounded-xl border border-[#3B6B4E]/20 bg-white/90 px-4 py-3 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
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
                            'inline-flex min-h-[38px] min-w-[9rem] items-center justify-between gap-3 rounded-full border px-4 py-1.5 text-sm font-semibold capitalize shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/30 disabled:cursor-not-allowed disabled:opacity-60',
                            roleBadgeClass(member.role),
                          ].join(' ')}
                        >
                          <span>{roleLabel(member.role)}</span>
                          <span
                            aria-hidden="true"
                            className={[
                              'h-2.5 w-2.5 border-b-2 border-r-2 border-current transition-transform',
                              openRoleMenuId === member.id ? 'rotate-[225deg]' : 'rotate-45',
                            ].join(' ')}
                          />
                        </button>
                        {openRoleMenuId === member.id ? (
                          <div
                            role="listbox"
                            aria-label={`Choose role for ${member.fullName}`}
                            className="absolute right-0 top-[calc(100%+0.45rem)] z-30 w-full min-w-[9rem] overflow-hidden rounded-2xl border border-[#d8e5dc] bg-white py-1.5 shadow-[0_18px_35px_rgba(26,46,34,0.16)]"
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
                            'inline-flex min-h-[38px] min-w-[9rem] items-center justify-between gap-3 rounded-full border px-4 py-1.5 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/30 disabled:cursor-not-allowed disabled:opacity-60',
                            statusBadgeClass(member.status),
                          ].join(' ')}
                        >
                          <span>{statusLabel(member.status)}</span>
                          <span
                            aria-hidden="true"
                            className={[
                              'h-2.5 w-2.5 border-b-2 border-r-2 border-current transition-transform',
                              openActionMenuId === member.id ? 'rotate-[225deg]' : 'rotate-45',
                            ].join(' ')}
                          />
                        </button>
                        {openActionMenuId === member.id ? (
                          <div
                            role="menu"
                            aria-label={`Member actions for ${member.fullName}`}
                            className="absolute right-0 top-[calc(100%+0.45rem)] z-30 w-full min-w-[11rem] overflow-hidden rounded-2xl border border-[#d8e5dc] bg-white py-1.5 shadow-[0_18px_35px_rgba(26,46,34,0.16)]"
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
                        className={`inline-flex min-h-[38px] items-center rounded-full border px-4 py-1.5 text-sm font-semibold capitalize shadow-sm ${statusBadgeClass(member.status)}`}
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
          <div className="mt-10 border-t border-[#3B6B4E]/20 pt-8">
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#3B6B4E] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#315C42]"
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
          <div className="max-h-full w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-2xl sm:p-8">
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
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E0D8] text-xl text-[#5C6D5F] hover:bg-[#F3EEE8]"
              >
                &times;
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
