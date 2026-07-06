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
  if (normalizedRole === 'admin') return 'border-[#45785A]/40 bg-[#45785A]/15 text-[#2d4a38]';
  if (normalizedRole === 'editor') return 'border-[#7BAE8A]/50 bg-[#7BAE8A]/15 text-[#2d5c3d]';
  if (normalizedRole === 'caregiver') return 'border-[#F2A97E]/50 bg-[#F2A97E]/15 text-[#8b4a24]';
  if (normalizedRole === 'viewer') return 'border-slate-300 bg-slate-100 text-slate-700';
  return 'border-[#7BAE8A]/30 bg-[#7BAE8A]/10 text-[#2d4a38]';
}

function statusBadgeClass(status: string | null) {
  const normalizedStatus = (status ?? '').toLowerCase();
  if (normalizedStatus === 'pending') return 'border-[#F2A97E]/55 bg-[#F2A97E]/18 text-[#8b4a24]';
  if (normalizedStatus === 'active') return 'border-[#7BAE8A]/55 bg-[#7BAE8A]/20 text-[#2d5c3d]';
  return 'border-slate-300 bg-slate-100 text-slate-600';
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
    try {
      await resendInvite({ memberId, profileId }).unwrap();
      toast.success('Invitation sent again. The new link is valid for 48 hours.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not resend this invitation.'));
    }
  }

  async function handleRoleChange(memberId: string, profileId: string, role: CircleMemberRole) {
    try {
      await updateMember({ memberId, profileId, data: { role } }).unwrap();
      toast.success('Member role updated.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update this member role.'));
    }
  }

  async function handleRemoveMember(memberId: string, profileId: string, memberName: string) {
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
          className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Welluna</p>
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
                      ? 'border-[#7BAE8A] bg-[#EBF4EE] text-[#2d6a4f]'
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

      <section className="rounded-[1.75rem] border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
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
                className="rounded-xl border border-[#7BAE8A]/20 bg-white/90 px-4 py-3 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-[#1a2e22]">{member.fullName?.trim() || 'Name not set'}</p>
                    <p className="mt-0.5 text-sm text-[#5c6d5f]">{member.email?.trim() || '-'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canManage ? (
                      <select
                        aria-label={`Role for ${member.fullName}`}
                        value={member.role}
                        disabled={updateState.isLoading}
                        onChange={(event) =>
                          void handleRoleChange(member.id, member.profileId, event.target.value as CircleMemberRole)
                        }
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize outline-none ${roleBadgeClass(member.role)}`}
                      >
                        {ROLE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${roleBadgeClass(member.role)}`}
                      >
                        {member.role ?? '-'}
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${statusBadgeClass(member.status)}`}
                    >
                      {member.status ?? '-'}
                    </span>
                    {canManage && member.status === 'pending' ? (
                      <button
                        type="button"
                        disabled={resendState.isLoading}
                        onClick={() => void handleResendInvite(member.id, member.profileId)}
                        className="rounded-full border border-[#7BAE8A] bg-white px-3 py-1 text-xs font-semibold text-[#45785A] transition hover:bg-[#EBF4EE] disabled:opacity-60"
                      >
                        Resend invite
                      </button>
                    ) : null}
                    {canManage ? (
                      <button
                        type="button"
                        disabled={deleteState.isLoading}
                        onClick={() => void handleRemoveMember(member.id, member.profileId, member.fullName)}
                        className="rounded-full border border-[#c45c4a]/40 bg-white px-3 py-1 text-xs font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2] disabled:opacity-60"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {activeProfile && canManage ? (
          <div className="mt-10 border-t border-[#7BAE8A]/20 pt-8">
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4A7A5C]"
            >
              Invite member
            </button>
          </div>
        ) : null}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href="/dashboard" className="font-medium text-[#45785A] underline-offset-2 hover:underline">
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
