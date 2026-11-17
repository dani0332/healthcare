'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { reportRoutes } from '@/lib/routes';
import { useGetDowngradePreviewQuery, useScheduleDowngradeMutation } from '@/store/api/subscriptionApi';
import type { DowngradePreview, SubscriptionPlanKey } from '@/types/subscription';

type Props = {
  plan: Exclude<SubscriptionPlanKey, 'essential'>;
  planName: string;
  billingPeriod: 'monthly' | 'annual';
  onClose: () => void;
  onScheduled: () => void;
};

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDate(value: string | null) {
  if (!value) return 'the end of your current billing period';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'the end of your current billing period'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** One row of the summary at the top: a limit, what is used, and whether it is over. */
function LimitTile({ label, detail, over }: { label: string; detail: string; over: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${over ? 'border-[#E8C9A0] bg-[#FFF8EF]' : 'border-[#E1EAE4] bg-white'}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#789087]">{label}</p>
      <p className={`mt-1 text-sm font-semibold ${over ? 'text-[#8B5A24]' : 'text-[#1A2E22]'}`}>{detail}</p>
    </div>
  );
}

/**
 * Choosing what stays active before moving to a smaller plan.
 *
 * ## Why this is not a list of things to delete
 *
 * The first version of this dialog refused the downgrade until the customer deleted care
 * profiles. That is a terrible trade to put in front of somebody: the cheaper plan costs
 * them a parent's entire record, permanently, and it made downgrading more destructive than
 * cancelling — which leaves everything intact. Nothing here deletes. Profiles over the
 * allowance are archived (readable, exportable, back on an upgrade), Care Circle members
 * over it are paused rather than removed, and documents over the storage allowance simply
 * stay where they are while new uploads are refused.
 *
 * ## Why all three limits are on one screen
 *
 * A move from Family to Duo can be over on profiles, on circle members and on storage at
 * once. Discovering the second after dealing with the first is what makes people abandon
 * the flow and ring support, so the summary at the top names all three before anything is
 * chosen.
 *
 * ## Why nothing happens today
 *
 * The change takes effect at the end of the period already paid for. Everything stays as it
 * is until then, which is why the confirm button says so and the date is repeated at the
 * bottom. Nobody is refunded and nobody loses access to a record on a day they did not
 * expect to.
 */
export function DowngradePlannerDialog({ plan, planName, billingPeriod, onClose, onScheduled }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const { data: preview, isLoading, isError } = useGetDowngradePreviewQuery({ plan });
  const [scheduleDowngrade, { isLoading: isScheduling }] = useScheduleDowngradeMutation();

  const [keptProfiles, setKeptProfiles] = useState<string[] | null>(null);
  const [keptMembers, setKeptMembers] = useState<string[] | null>(null);

  /**
   * A sensible first answer, so nobody starts from an empty form.
   *
   * Oldest first, and the profile the owner marked as themselves ahead of the rest: the
   * same order the server restores in, so what the dialog proposes and what an upgrade
   * would bring back are the same shape. They can change it; most will not have to.
   */
  const defaults = useMemo(() => {
    if (!preview) return null;
    const profileRoom = preview.limits.maxProfiles ?? preview.profiles.items.length;
    const profiles = preview.profiles.items.slice(0, profileRoom).map((profile) => profile.id);

    const seats = preview.limits.maxCircleMembersPerProfile;
    const members = preview.circleMembers.byProfile
      .filter((group) => profiles.includes(group.profileId))
      .flatMap((group) => group.members.slice(0, seats ?? group.members.length).map((member) => member.id));

    return { profiles, members };
  }, [preview]);

  useEffect(() => {
    if (defaults && keptProfiles === null) {
      setKeptProfiles(defaults.profiles);
      setKeptMembers(defaults.members);
    }
  }, [defaults, keptProfiles]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const profiles = keptProfiles ?? [];
  const members = keptMembers ?? [];

  function toggleProfile(id: string, group: DowngradePreview['circleMembers']['byProfile'][number] | undefined) {
    setKeptProfiles((current) => {
      const list = current ?? [];
      return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
    });
    // Dropping a profile drops its members from the count too: they are not competing for a
    // seat on a profile nobody is keeping.
    if (group) {
      const ids = new Set(group.members.map((member) => member.id));
      setKeptMembers((current) => (current ?? []).filter((item) => !ids.has(item)));
    }
  }

  function toggleMember(id: string) {
    setKeptMembers((current) => {
      const list = current ?? [];
      return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
    });
  }

  const profileLimit = preview?.limits.maxProfiles ?? null;
  const profilesOver = profileLimit !== null && profiles.length > profileLimit;
  const nothingKept = (preview?.profiles.current ?? 0) > 0 && profiles.length === 0;

  const seatLimit = preview?.limits.maxCircleMembersPerProfile ?? null;
  const overloadedGroups = (preview?.circleMembers.byProfile ?? []).filter((group) => {
    if (!profiles.includes(group.profileId) || seatLimit === null) return false;
    return group.members.filter((member) => members.includes(member.id)).length > seatLimit;
  });

  const ready = Boolean(preview) && !profilesOver && !nothingKept && overloadedGroups.length === 0;
  const archiving = (preview?.profiles.items ?? []).filter((profile) => !profiles.includes(profile.id));

  async function confirm() {
    if (!preview || !ready) return;
    try {
      await scheduleDowngrade({ plan, billingPeriod, keepProfileIds: profiles, keepCircleMemberIds: members }).unwrap();
      toast.success(`You will move to ${planName} on ${formatDate(preview.effectiveAt)}.`);
      onScheduled();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not schedule this plan change.'));
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#13251D]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="downgrade-planner-title"
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="border-b border-[#E2E8E4] px-5 py-4 sm:px-6">
          <h2 id="downgrade-planner-title" className="text-xl font-semibold text-[#1A2E22]">
            Moving to {planName}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#6C8175]">
            {preview
              ? `Nothing changes until ${formatDate(preview.effectiveAt)}, the end of the period you have already paid for. Choose what stays active from then.`
              : 'Checking what this would mean for your account...'}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading your account...</p> : null}
          {isError ? <p className="text-sm text-[#9B4336]">We could not check your account just now. Please try again.</p> : null}

          {preview ? (
            <>
              {/* All three at once. Finding out about the second after settling the first is
                  what makes people give up halfway through. */}
              <div className="grid gap-2 sm:grid-cols-3">
                <LimitTile
                  label="Care profiles"
                  detail={`${preview.profiles.current} of ${preview.limits.maxProfiles ?? 'unlimited'}`}
                  over={preview.profiles.overBy > 0}
                />
                <LimitTile
                  label="Circle members"
                  detail={
                    preview.limits.maxCircleMembersPerProfile === null
                      ? 'Unlimited'
                      : `${preview.limits.maxCircleMembersPerProfile} per profile`
                  }
                  over={preview.circleMembers.byProfile.some((group) => group.overBy > 0)}
                />
                <LimitTile
                  label="Storage"
                  detail={`${formatBytes(preview.storage.used)} of ${
                    preview.limits.storageBytes === null ? 'unlimited' : formatBytes(preview.limits.storageBytes)
                  }`}
                  over={preview.storage.overBy > 0}
                />
              </div>

              {preview.storage.overBy > 0 ? (
                <p className="mt-3 rounded-xl border border-[#E8C9A0] bg-[#FFF8EF] p-3 text-sm leading-6 text-[#8B5A24]">
                  You are {formatBytes(preview.storage.overBy)} over {planName}&apos;s storage. Your documents stay
                  exactly where they are — nothing is deleted — but you will not be able to upload anything new until
                  you remove some files or move back to a larger plan.
                </p>
              ) : null}

              <section className="mt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1A2E22]">Care profiles to keep active</h3>
                  <p className={`text-sm ${profilesOver ? 'font-semibold text-[#9B4336]' : 'text-[#6C8175]'}`} aria-live="polite">
                    {profiles.length} of {preview.limits.maxProfiles ?? preview.profiles.items.length} chosen
                  </p>
                </div>
                <p className="mt-1 text-xs leading-5 text-[#789087]">
                  The rest are archived: still readable, still printable, and back the moment you move to a larger plan.
                  Nothing is deleted.
                </p>

                <ul className="mt-3 space-y-2">
                  {preview.profiles.items.map((profile) => {
                    const group = preview.circleMembers.byProfile.find((item) => item.profileId === profile.id);
                    const keeping = profiles.includes(profile.id);
                    return (
                      <li
                        key={profile.id}
                        className={`rounded-xl border p-3 ${keeping ? 'border-[#B8D9C2] bg-[#F6FBF8]' : 'border-[#E1EAE4] bg-white'}`}
                      >
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={keeping}
                            onChange={() => toggleProfile(profile.id, group)}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#108135]"
                            aria-label={`Keep ${profile.fullName} active`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[#1A2E22]">{profile.fullName}</span>
                            <span className="block text-xs text-[#789087]">
                              {profile.relationship}
                              {profile.circleMembers > 0
                                ? ` · ${profile.circleMembers} circle member${profile.circleMembers === 1 ? '' : 's'}`
                                : ''}
                            </span>
                          </span>
                          {!keeping ? (
                            <span className="shrink-0 rounded-md bg-[#F3EFE7] px-2 py-1 text-[11px] font-semibold text-[#7A6A4F]">
                              Will be archived
                            </span>
                          ) : null}
                        </label>

                        {/* Who stays active on a profile only matters if the profile does. */}
                        {keeping && group && seatLimit !== null && group.members.length > seatLimit ? (
                          <div className="mt-3 border-t border-[#E1EAE4] pt-3">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <p className="text-xs font-semibold text-[#1A2E22]">Care Circle members to keep active</p>
                              <p
                                className={`text-xs ${
                                  group.members.filter((member) => members.includes(member.id)).length > seatLimit
                                    ? 'font-semibold text-[#9B4336]'
                                    : 'text-[#6C8175]'
                                }`}
                                aria-live="polite"
                              >
                                {group.members.filter((member) => members.includes(member.id)).length} of {seatLimit}
                              </p>
                            </div>
                            <p className="mt-1 text-xs leading-5 text-[#789087]">
                              The rest are paused, not removed. They keep their role and we let them know.
                            </p>
                            <ul className="mt-2 space-y-1">
                              {group.members.map((member) => (
                                <li key={member.id}>
                                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white">
                                    <input
                                      type="checkbox"
                                      checked={members.includes(member.id)}
                                      onChange={() => toggleMember(member.id)}
                                      className="h-4 w-4 shrink-0 accent-[#108135]"
                                      aria-label={`Keep ${member.fullName ?? member.email} active`}
                                    />
                                    <span className="min-w-0 flex-1 truncate text-xs text-[#1A2E22]">
                                      {member.fullName ?? member.email}
                                      <span className="text-[#789087]"> · {member.role}</span>
                                    </span>
                                  </label>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Offered before confirming, not after: the point of an export is to have it
                  in hand before anything changes. */}
              {archiving.length > 0 ? (
                <section className="mt-5 rounded-xl border border-[#E1EAE4] bg-[#FBFDFC] p-3">
                  <h3 className="text-sm font-semibold text-[#1A2E22]">Take a copy first?</h3>
                  <p className="mt-1 text-xs leading-5 text-[#789087]">
                    Archived profiles stay readable in Welluna, but you may want a printable record to keep or share.
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {archiving.map((profile) => (
                      <li key={profile.id}>
                        <Link
                          href={`${reportRoutes.list}?profileId=${encodeURIComponent(profile.id)}`}
                          target="_blank"
                          className="inline-flex items-center rounded-md border border-[#DCE4DE] bg-white px-3 py-1.5 text-xs font-semibold text-[#16803B] transition hover:bg-[#EBF4EE]"
                        >
                          Printable report — {profile.fullName}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="border-t border-[#E2E8E4] px-5 py-4 sm:px-6">
          {preview && !ready ? (
            <p className="mb-2 text-xs font-semibold text-[#9B4336]" role="alert">
              {nothingKept
                ? 'Keep at least one care profile active.'
                : profilesOver
                  ? `${planName} keeps ${preview.limits.maxProfiles} care profile${preview.limits.maxProfiles === 1 ? '' : 's'} active. Clear one to continue.`
                  : `Too many Care Circle members chosen on ${overloadedGroups[0]?.profileName}.`}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DCE4DE] px-4 py-2 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F5F8F6]"
            >
              Keep my current plan
            </button>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={!ready || isScheduling}
              data-testid="downgrade-confirm"
              className="rounded-lg bg-[#108135] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isScheduling ? 'Scheduling...' : `Switch to ${planName} on ${formatDate(preview?.effectiveAt ?? null)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
