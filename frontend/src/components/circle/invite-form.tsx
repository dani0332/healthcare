'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useInviteCircleMemberMutation } from '@/store/api/circleApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { trackEvent } from '@/lib/analytics';
import { useGetProfileRolesQuery } from '@/store/api/profileRolesApi';
import type { CircleMemberRole } from '@/types/circle';
import type { ProfileModuleAction } from '@/types/profile-roles';
import { profileRelationshipOptions } from '@/lib/profiles';
import { ThemedSelect } from '@/components/shared/themed-select';

/**
 * Artwork and a one-liner for the four built-in roles.
 *
 * The roles themselves come from the profile, because an owner can change what they grant
 * and can add their own. This is only how each one is presented when it is one of the four
 * the platform ships; a custom role falls back to its own description.
 */
const BUILT_IN_ROLE_PRESENTATION: Record<string, { description: string; icon: string }> = {
  admin: { description: 'Full access, can invite others', icon: 'admin.svg' },
  editor: { description: 'Can edit care details', icon: 'caregiver.svg' },
  caregiver: { description: 'Can add notes and log daily care', icon: 'caregiver.svg' },
  viewer: { description: 'Read-only access', icon: 'viiewer.svg' },
};

const ACTION_LABELS: Record<ProfileModuleAction, string> = {
  view: 'View',
  add: 'Add',
  edit: 'Edit',
  delete: 'Delete',
};

type Props = {
  profileId: string;
  onSuccess?: () => void;
  /** Whether the form repeats its own heading. False when the page already has one. */
  showIntro?: boolean;
};

const PHONE_ALLOWED_CHARACTERS = /^[\d\s().-]*$/;

const PHONE_COUNTRY_OPTIONS = [
  { value: '+1', label: '+1', flag: 'US', placeholder: '201 555 0123', minDigits: 10, maxDigits: 10 },
  { value: '+44', label: '+44', flag: 'GB', placeholder: '7123 456789', minDigits: 9, maxDigits: 10 },
  { value: '+61', label: '+61', flag: 'AU', placeholder: '412 345 678', minDigits: 9, maxDigits: 9 },
  { value: '+64', label: '+64', flag: 'NZ', placeholder: '21 123 4567', minDigits: 8, maxDigits: 10 },
  { value: '+91', label: '+91', flag: 'IN', placeholder: '98765 43210', minDigits: 10, maxDigits: 10 },
  { value: '+92', label: '+92', flag: 'PK', placeholder: '300 1234567', minDigits: 10, maxDigits: 10 },
  { value: '+971', label: '+971', flag: 'AE', placeholder: '50 123 4567', minDigits: 9, maxDigits: 9 },
];

function isValidPhoneNumber(countryCode: string, value: string) {
  const country = PHONE_COUNTRY_OPTIONS.find((option) => option.value === countryCode);
  const localDigits = value.replace(/\D/g, '');
  return Boolean(
    country &&
      PHONE_ALLOWED_CHARACTERS.test(value) &&
      localDigits.length >= country.minDigits &&
      localDigits.length <= country.maxDigits,
  );
}

function CountryFlag({ country }: { country: string }) {
  const commonProps = { className: 'h-4 w-6 shrink-0', viewBox: '0 0 24 16', 'aria-hidden': true } as const;

  if (country === 'US') {
    return (
      <svg {...commonProps}>
        <rect width="24" height="16" rx="1.5" fill="#fff" />
        <path d="M0 0h24v2H0zm0 4h24v2H0zm0 4h24v2H0zm0 4h24v2H0z" fill="#d94141" />
        <path d="M0 0h10v9H0z" fill="#315ca8" />
        <path d="M2 1.5h1v1H2zm3 0h1v1H5zm-1.5 2h1v1h-1zm3 0h1v1h-1zM2 5.5h1v1H2zm3 0h1v1H5z" fill="#fff" />
      </svg>
    );
  }

  if (country === 'GB') {
    return <svg {...commonProps}><rect width="24" height="16" rx="1.5" fill="#244a9b" /><path d="m0 0 24 16M24 0 0 16" stroke="#fff" strokeWidth="4" /><path d="m0 0 24 16M24 0 0 16" stroke="#d94141" strokeWidth="1.5" /><path d="M10 0h4v16h-4zM0 6h24v4H0z" fill="#fff" /><path d="M11 0h2v16h-2zM0 7h24v2H0z" fill="#d94141" /></svg>;
  }

  if (country === 'AU' || country === 'NZ') {
    return <svg {...commonProps}><rect width="24" height="16" rx="1.5" fill="#1f4f9c" /><path d="M0 0 10 7M10 0 0 7" stroke="#fff" strokeWidth="2" /><path d="M0 0 10 7M10 0 0 7" stroke="#d94141" strokeWidth=".7" /><path d="M4 0h2v7H4zM0 2.5h10v2H0z" fill="#fff" /><path d="M4.7 0h.6v7h-.6zM0 3.2h10v.6H0z" fill="#d94141" /><path d="m18 4 .7 2h2l-1.6 1.2.6 2-1.7-1.2-1.7 1.2.6-2L16.3 6h2zM13 12l.5 1.3h1.4l-1.1.8.4 1.3-1.2-.8-1.1.8.4-1.3-1.1-.8h1.4z" fill="#fff" /></svg>;
  }

  if (country === 'IN') {
    return <svg {...commonProps}><path d="M0 0h24v5.33H0z" fill="#f28c28" /><path d="M0 5.33h24v5.34H0z" fill="#fff" /><path d="M0 10.67h24V16H0z" fill="#259b55" /><circle cx="12" cy="8" r="2" fill="none" stroke="#315ca8" strokeWidth=".7" /></svg>;
  }

  if (country === 'PK') {
    return <svg {...commonProps}><rect width="24" height="16" rx="1.5" fill="#146b45" /><path d="M0 0h6v16H0z" fill="#fff" /><circle cx="14" cy="8" r="4" fill="#fff" /><circle cx="15.5" cy="6.5" r="4" fill="#146b45" /></svg>;
  }

  if (country === 'AE') {
    return <svg {...commonProps}><path d="M0 0h24v5.33H0z" fill="#229653" /><path d="M0 5.33h24v5.34H0z" fill="#fff" /><path d="M0 10.67h24V16H0z" fill="#111" /><path d="M0 0h5v16H0z" fill="#d94141" /></svg>;
  }

  return <span aria-hidden="true" className="flex h-4 w-6 shrink-0 items-center justify-center rounded-sm bg-[#2c6f9e] text-[8px] font-bold text-white">{country}</span>;
}

export function InviteForm({ profileId, onSuccess, showIntro = true }: Props) {
  const [inviteMember, { isLoading }] = useInviteCircleMemberMutation();
  const { data: profiles = [], isLoading: profilesLoading } = useGetProfilesQuery();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState<string>(PHONE_COUNTRY_OPTIONS[0].value);
  const [relationship, setRelationship] = useState('');
  const [role, setRole] = useState<string>('viewer');
  const [selectedProfileIds, setSelectedProfileIds] = useState<string[]>([profileId]);
  const [profileSelectionInitialized, setProfileSelectionInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  /**
   * Every care profile this invitation could be for.
   *
   * This was filtered to the one profile whose page the form was opened from, with its
   * checkbox disabled — so an account with two profiles could invite somebody to one of them
   * and then had to repeat the whole invitation, from the other profile's page, to give the
   * same person access to the second. One invitation, several profiles, is what the server
   * has always accepted.
   *
   * Limited to profiles the inviter may actually manage the circle of: the server checks
   * `circle.add` on each one and would refuse the rest, and offering a box that cannot be
   * ticked successfully is worse than not offering it.
   */
  const availableProfiles = useMemo(
    () => profiles.filter((profile) => profile.id === profileId || profile.canManageCircle),
    [profileId, profiles],
  );
  // The profile whose page this is, and only that one. Ticking the rest by default would
  // hand a new caregiver the whole family's records because nobody noticed the boxes.
  const defaultProfileIds = useMemo(() => [profileId], [profileId]);
  const selectedProfiles = availableProfiles.filter((profile) => selectedProfileIds.includes(profile.id));

  // The roles this profile actually offers, including any the owner has defined. Owner is
  // left out: ownership is not something an invitation can grant.
  const { data: roleData } = useGetProfileRolesQuery(profileId, { skip: !profileId });
  const roleOptions = useMemo(
    () => (roleData?.roles ?? []).filter((option) => option.slug !== 'owner'),
    [roleData],
  );
  const selectedRoleDefinition = roleOptions.find((option) => option.slug === role) ?? null;
  const grantedPermissions = useMemo(
    () => new Set(selectedRoleDefinition?.permissions ?? []),
    [selectedRoleDefinition],
  );
  const selectedPhoneCountry = PHONE_COUNTRY_OPTIONS.find((option) => option.value === phoneCountryCode) ?? PHONE_COUNTRY_OPTIONS[0];
  const fieldClass =
    'w-full rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 text-sm leading-6 text-[#1A2E22] outline-none placeholder:text-[#789087] transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15 disabled:cursor-not-allowed disabled:opacity-60';
  const labelClass = 'mb-1.5 block text-sm font-medium text-[#2d4a38]';
  const relationshipOptions = profileRelationshipOptions.filter((option) => option.value !== 'self');

  const phoneCountryDisplay = (
    <span className="flex items-center gap-2">
      <CountryFlag country={selectedPhoneCountry.flag} />
      <span>{selectedPhoneCountry.label}</span>
    </span>
  );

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

    // These four were conditional on the layout being the new one. With one layout left,
    // they are simply the form's validation.
    if (!fullName.trim()) {
      const message = "Please enter the caregiver's full name.";
      setError(message);
      toast.error(message);
      return;
    }

    if (!email.trim()) {
      const message = "Please enter the caregiver's email address.";
      setError(message);
      toast.error(message);
      return;
    }

    if (phone && !isValidPhoneNumber(phoneCountryCode, phone)) {
      const message = 'Enter a valid mobile number for the selected country.';
      setError(message);
      toast.error(message);
      return;
    }

    if (!relationship) {
      const message = "Please select the caregiver's relationship.";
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
        // `role` stays for the server's own validation; `roleSlug` is what actually decides,
        // and is the only one that can name a custom role.
        role: (BUILT_IN_ROLE_PRESENTATION[role] ? role : 'viewer') as CircleMemberRole,
        roleSlug: role,
      }).unwrap();

      trackEvent('care_circle_invite_sent', { role });

      setEmail('');
      setFullName('');
      setPhone('');
      setPhoneCountryCode(PHONE_COUNTRY_OPTIONS[0].value);
      setRelationship('');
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
          <div id="invite-form-error" className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
            {error}
          </div>
        ) : null}

        {success ? (
          <div className="rounded-xl border border-[#3B6B4E]/45 bg-[#EBF4EE] px-4 py-3 text-sm text-[#2d5c3d]" role="status">
            {success}
          </div>
        ) : null}

        <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
          {showIntro ? (
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EFF7F1] text-[#0B8738]" aria-hidden>
                <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <circle cx="9" cy="7" r="3" />
                  <path d="M3.5 20c.4-3.2 2.2-5 5.5-5s5.1 1.8 5.5 5M17 8v6M14 11h6" strokeLinecap="round" />
                </svg>
              </span>
              <div>
                <h2 className="text-lg font-semibold text-[#1A2E22]">Invite a Caregiver</h2>
                <p className="mt-1 text-sm leading-5 text-[#789087]">
                  Invite family members, doctors, or other caregivers to help manage and support this care profile.
                </p>
              </div>
            </div>
          ) : null}

          <div className={showIntro ? 'mt-6 rounded-xl border border-[#DDE7E1] p-5 sm:p-6' : 'rounded-xl border border-[#DDE7E1] p-5 sm:p-6'}>
            <h3 className="text-base font-semibold text-[#0B8738]">1. Caregiver Information</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="invite-full-name-locked">Full Name<span className="text-[#E12832]">*</span></label>
                <input
                  id="invite-full-name-locked"
                  name="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className={fieldClass}
                  placeholder="Enter full name"
                  autoComplete="name"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="invite-email-locked">Email Address<span className="text-[#E12832]">*</span></label>
                <input
                  id="invite-email-locked"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={fieldClass}
                  placeholder="Enter email address"
                  autoComplete="email"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="invite-phone-locked">Phone Number</label>
                <div className="flex min-w-0 items-start gap-2">
                  <ThemedSelect
                    id="invite-phone-country-code"
                    ariaLabel="Mobile country code"
                    value={phoneCountryCode}
                    options={PHONE_COUNTRY_OPTIONS}
                    onChange={setPhoneCountryCode}
                    disabled={isLoading}
                    variant="field"
                    chevronVariant="css"
                    menuWidth={180}
                    selectedContent={phoneCountryDisplay}
                    renderOption={(option) => (
                      <span className="flex items-center gap-2">
                        <CountryFlag country={PHONE_COUNTRY_OPTIONS.find((country) => country.value === option.value)?.flag ?? 'US'} />
                        <span>{option.label}</span>
                      </span>
                    )}
                    className={`${fieldClass} !w-[104px] shrink-0 px-3`}
                  />
                  <input
                    id="invite-phone-locked"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      if (PHONE_ALLOWED_CHARACTERS.test(nextValue)) setPhone(nextValue);
                    }}
                    className={`${fieldClass} min-w-0 flex-1`}
                    placeholder={selectedPhoneCountry.placeholder}
                    autoComplete="tel-national"
                    maxLength={20}
                    aria-describedby="invite-phone-help invite-form-error"
                  />
                </div>
                <p id="invite-phone-help" className="mt-1 text-xs text-[#789087]">Enter a valid mobile number for the selected country.</p>
              </div>
              <div>
                <label className={labelClass} htmlFor="invite-relationship-locked">Relationship<span className="text-[#E12832">*</span></label>
                <ThemedSelect
                  id="invite-relationship-locked"
                  ariaLabel="Relationship"
                  value={relationship}
                  options={relationshipOptions}
                  onChange={setRelationship}
                  disabled={isLoading}
                  variant="field"
                  placeholder="Select relationship..."
                  className={fieldClass}
                />
              </div>
            </div>

            <div className="mt-5">
              <p className={labelClass}>Care Profile Access<span className="text-[#E12832]">*</span></p>
              <p className="mb-3 text-sm text-[#789087]">Tick every care profile this person should be able to see.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {profilesLoading ? <p className="text-sm text-[#789087]">Loading care profiles...</p> : availableProfiles.map((profile) => {
                  const checked = selectedProfileIds.includes(profile.id);
                  return (
                    <label key={profile.id} className={`flex min-h-12 items-center gap-3 rounded-lg border px-4 py-3 text-sm transition ${checked ? 'border-[#8DC6A1] bg-[#F3F9F5] text-[#1A2E22] ring-1 ring-[#8DC6A1]' : 'border-[#DDE7E1] bg-white text-[#789087] hover:border-[#B9D8C3] hover:bg-[#FBFDFC]'}`}>
                      <input type="checkbox" checked={checked} onChange={() => toggleProfile(profile.id)} disabled={isLoading} className="h-4 w-4 shrink-0 rounded border-[#9AB8A5] text-[#0B8738] focus:ring-[#0B8738] disabled:cursor-not-allowed disabled:opacity-70" />
                      <span className="min-w-0 font-medium leading-5">{profile.fullName}</span>
                    </label>
                  );
                })}
              </div>
              {!profilesLoading && !availableProfiles.length ? <p className="text-sm text-[#789087]">No care profiles are available for invitation access.</p> : null}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
          <h3 className="text-base font-semibold text-[#0B8738]">2. Access Level</h3>
          <p className="mt-1 text-sm text-[#789087]">Choose how much access this caregiver will have.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {roleOptions.map((option) => {
              const isSelected = option.slug === role;
              const presentation = BUILT_IN_ROLE_PRESENTATION[option.slug];
              return (
                <button
                  key={option.slug}
                  type="button"
                  onClick={() => setRole(option.slug)}
                  className={`flex h-full min-w-0 flex-col rounded-xl border p-3 text-left transition sm:p-4 ${isSelected ? 'border-[#8DC6A1] bg-[#F3F9F5] ring-1 ring-[#8DC6A1]' : 'border-[#DDE7E1] bg-white hover:border-[#B9D8C3] hover:bg-[#FBFDFC]'}`}
                  aria-pressed={isSelected}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-lg font-semibold leading-6 text-[#1A2E22]">{option.name}</span>
                    <span className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 ${isSelected ? 'border-[#0B8738] bg-[#0B8738] shadow-[inset_0_0_0_3px_white]' : 'border-[#C9D6CE] bg-white'}`} aria-hidden />
                  </span>
                  <span className="mt-2 flex min-w-0 items-start gap-3">
                    {presentation ? (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EFF7F1]">
                        <img src={`/images/dashboard/${presentation.icon}`} alt="" width={34} height={34} className="h-[34px] w-[34px]" />
                      </span>
                    ) : null}
                    <span className="self-start pt-1 text-sm leading-5 text-[#789087]">
                      {option.description ?? presentation?.description ?? 'A role defined for this care profile.'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
          <h3 className="text-base font-semibold text-[#0B8738]">3. Permissions</h3>
          <p className="mt-1 text-sm text-[#789087]">
            This is exactly what {selectedRoleDefinition?.name ?? 'the selected role'} can do on this profile. Change it
            under Roles &amp; permissions, and it changes for everyone on the role.
          </p>
          <div className="mt-5 space-y-2">
            {(roleData?.modules ?? []).map((module) => {
              const granted = module.actions.filter((action) => grantedPermissions.has(`${module.key}.${action}`));

              return (
                <div
                  key={module.key}
                  className="flex min-w-0 flex-col gap-1 border-b border-[#EDF3EF] pb-2 last:border-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                >
                  <span className="text-sm font-medium leading-5 text-[#1A2E22]">{module.label}</span>
                  {granted.length === 0 ? (
                    <span className="text-sm text-[#A6B5AC]">No access</span>
                  ) : (
                    <span className="flex flex-wrap gap-1.5">
                      {granted.map((action) => (
                        <span
                          key={action}
                          className="rounded-full bg-[#EFF7F1] px-2.5 py-0.5 text-xs font-semibold text-[#0B6B2E]"
                        >
                          {module.actionLabels?.[action] ?? ACTION_LABELS[action]}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
            {!roleData ? <p className="text-sm text-[#789087]">Loading what each role can do...</p> : null}
          </div>
        </section>

        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#DDE7E1] pt-6 sm:flex-row">
          <button type="button" onClick={() => onSuccess?.()} className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#1A2E22] bg-white px-7 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7]">
            Cancel
          </button>
          <button type="submit" disabled={isLoading || selectedProfileIds.length === 0} className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#0B8738] px-8 text-sm font-semibold text-white transition hover:bg-[#08732F] disabled:cursor-not-allowed disabled:opacity-60">
            {isLoading ? 'Sending...' : 'Send Invitation'}
          </button>
        </div>
      </form>
    );
}
