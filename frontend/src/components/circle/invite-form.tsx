'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useInviteCircleMemberMutation } from '@/store/api/circleApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import type { CircleMemberRole } from '@/types/circle';

const ROLE_OPTIONS: { value: CircleMemberRole; label: string; description: string }[] = [
  {
    value: 'admin',
    label: 'Admin',
    description: 'Full access, can invite others',
  },
  {
    value: 'editor',
    label: 'Editor',
    description: 'Can edit care details',
  },
  {
    value: 'caregiver',
    label: 'Caregiver',
    description: 'Can add notes and log daily care',
  },
  {
    value: 'viewer',
    label: 'Viewer',
    description: 'Read-only access',
  },
];

type Props = {
  profileId: string;
  onSuccess?: () => void;
};

export function InviteForm({ profileId, onSuccess }: Props) {
  const [inviteMember, { isLoading }] = useInviteCircleMemberMutation();
  const { data: profiles = [], isLoading: profilesLoading } = useGetProfilesQuery();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<CircleMemberRole>('viewer');
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [selectedProfileIds, setSelectedProfileIds] = useState<string[]>([profileId]);
  const [profileSelectionInitialized, setProfileSelectionInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const manageableProfiles = useMemo(() => profiles.filter((profile) => profile.canManageCircle), [profiles]);
  const availableProfiles = useMemo(
    () => (manageableProfiles.length ? manageableProfiles : profiles.filter((profile) => profile.id === profileId)),
    [manageableProfiles, profileId, profiles],
  );
  const defaultProfileIds = useMemo(() => {
    const defaults = availableProfiles.length ? availableProfiles.map((profile) => profile.id) : [profileId];
    return Array.from(new Set(defaults));
  }, [availableProfiles, profileId]);
  const selectedProfiles = availableProfiles.filter((profile) => selectedProfileIds.includes(profile.id));
  const selected = ROLE_OPTIONS.find((option) => option.value === role) ?? ROLE_OPTIONS[3];
  const fieldClass =
    'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]';

  useEffect(() => {
    if (profilesLoading || profileSelectionInitialized) {
      return;
    }

    setSelectedProfileIds(defaultProfileIds);
    setProfileSelectionInitialized(true);
  }, [defaultProfileIds, profilesLoading, profileSelectionInitialized]);

  function toggleProfile(profileIdToToggle: string) {
    setSelectedProfileIds((current) =>
      current.includes(profileIdToToggle)
        ? current.filter((selectedProfileId) => selectedProfileId !== profileIdToToggle)
        : [...current, profileIdToToggle],
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (selectedProfileIds.length === 0) {
      const message = 'Select at least one care profile for this invitation.';
      setError(message);
      toast.error(message);
      return;
    }

    try {
      await inviteMember({
        profileId,
        profileIds: selectedProfileIds,
        email,
        fullName,
        role,
      }).unwrap();

      setEmail('');
      setFullName('');
      setRole('viewer');
      setSelectedProfileIds(defaultProfileIds);
      const message = 'Invitation sent. They will appear in the list as pending until they accept.';
      setSuccess(message);
      toast.success(message);
      onSuccess?.();
    } catch (inviteError) {
      const message = getApiErrorMessage(inviteError, 'We could not send that invitation.');
      setError(message);
      toast.error(message);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div
          className="rounded-xl border border-[#3B6B4E]/45 bg-[#3B6B4E]/12 px-4 py-3 text-sm text-[#2d5c3d]"
          role="status"
        >
          {success}
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor="invite-email">
          Invitee email <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="invite-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={fieldClass}
          placeholder="name@example.com"
          autoComplete="email"
        />
        <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
          If they do not have a Welluna account yet, they can create one from the invitation link.
        </p>
      </div>

      <div>
        <label className={labelClass} htmlFor="invite-full-name">
          Full name <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="invite-full-name"
          name="fullName"
          type="text"
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          className={fieldClass}
          placeholder="Their name as it should appear in Welluna"
          autoComplete="name"
        />
      </div>

      <div>
        <p className={labelClass}>
          Care profile access <span className="text-[#b85a2c]">*</span>
        </p>
        <div className="space-y-2 rounded-xl border border-[#3B6B4E]/25 bg-[#F7FBF8] p-3">
          {profilesLoading ? (
            <p className="text-sm text-[#5C6D5F]">Loading care profiles...</p>
          ) : availableProfiles.length ? (
            availableProfiles.map((profile) => (
              <label
                key={profile.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#3B6B4E]/20 bg-white px-3 py-2 text-sm text-[#1A2E22] shadow-sm transition hover:border-[#3B6B4E]/45"
              >
                <input
                  type="checkbox"
                  checked={selectedProfileIds.includes(profile.id)}
                  onChange={() => toggleProfile(profile.id)}
                  className="h-4 w-4 rounded border-[#3B6B4E]/50 text-[#3B6B4E] focus:ring-[#3B6B4E]"
                />
                <span className="font-medium">{profile.fullName}</span>
              </label>
            ))
          ) : (
            <p className="text-sm text-[#5C6D5F]">No care profiles are available for invitation access.</p>
          )}
        </div>
        <p className="mt-2 text-xs leading-5 text-[#5C6D5F]">
          All care profiles are selected by default. Uncheck any profile this invitee should not access.
        </p>
        {selectedProfiles.length ? (
          <p className="mt-1 text-xs font-semibold text-[#315C42]">
            {selectedProfiles.length} profile{selectedProfiles.length === 1 ? '' : 's'} selected
          </p>
        ) : null}
      </div>

      <div>
        <p className={labelClass} id="invite-role-label">
          Role <span className="text-[#b85a2c]">*</span>
        </p>
        <div
          className="relative"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setRoleMenuOpen(false);
            }
          }}
        >
          <button
            type="button"
            aria-labelledby="invite-role-label"
            aria-haspopup="listbox"
            aria-expanded={roleMenuOpen}
            onClick={() => setRoleMenuOpen((open) => !open)}
            className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border border-[#3B6B4E]/40 bg-white px-4 py-2.5 text-left text-sm font-semibold text-[#1a2e22] shadow-sm outline-none transition hover:bg-[#F6FAF7] focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/30"
          >
            <span>
              {selected.label}
              <span className="ml-2 font-normal text-[#5C6D5F]">{selected.description}</span>
            </span>
            <span
              aria-hidden="true"
              className={[
                'h-2.5 w-2.5 shrink-0 border-b-2 border-r-2 border-[#315C42] transition-transform',
                roleMenuOpen ? 'rotate-[225deg]' : 'rotate-45',
              ].join(' ')}
            />
          </button>
          {roleMenuOpen ? (
            <div
              role="listbox"
              aria-labelledby="invite-role-label"
              className="absolute left-0 top-[calc(100%+0.45rem)] z-30 w-full overflow-hidden rounded-2xl border border-[#d8e5dc] bg-white py-1.5 shadow-[0_18px_35px_rgba(26,46,34,0.16)]"
            >
              {ROLE_OPTIONS.map((option) => {
                const isSelected = option.value === role;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setRole(option.value);
                      setRoleMenuOpen(false);
                    }}
                    className={[
                      'flex w-full flex-col px-4 py-3 text-left text-sm transition',
                      isSelected ? 'bg-[#EBF4EE] text-[#1f5138]' : 'text-[#315C42] hover:bg-[#F6FAF7]',
                    ].join(' ')}
                  >
                    <span className="font-semibold">{option.label}</span>
                    <span className="mt-0.5 text-xs text-[#5C6D5F]">{option.description}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <p className="mt-2 rounded-lg border border-[#F2A97E]/30 bg-[#F2A97E]/10 px-3 py-2 text-xs leading-relaxed text-[#5c3d28]">
          <span className="font-semibold text-[#2d4a38]">{selected.label}:</span> {selected.description}
        </p>
      </div>

      <div className="border-t border-[#3B6B4E]/20 pt-6">
        <button
          type="submit"
          disabled={isLoading || selectedProfileIds.length === 0}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#3B6B4E] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#315C42] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              Sending...
            </span>
          ) : (
            'Send invitation'
          )}
        </button>
      </div>
    </form>
  );
}
