'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useDeleteProfileMutation, useGetProfilesQuery } from '@/store/api/profilesApi';
import type { PlanLimitDetails } from './plan-limit-dialog';
import type { SubscriptionPlanKey } from '@/types/subscription';

type Props = {
  /** The refusal the server sent, which already carries the arithmetic and the wording. */
  details: PlanLimitDetails;
  targetPlan: SubscriptionPlanKey;
  targetPlanName: string;
  /** Retry the switch. Called when the account finally fits. */
  onContinue: () => void;
  onClose: () => void;
  isSwitching?: boolean;
};

/**
 * What happens when somebody picks a plan that holds fewer care profiles than they have.
 *
 * Before this, nothing happened — the question had no answer anywhere in the product. An
 * account on Family with four care profiles could move to Solo, which allows one, and keep
 * all four: readable, editable, and invisible to every limit in the system, because limits
 * were only ever checked when something was *created*.
 *
 * Refusing is the easy half. The hard half is that a refusal on its own is a dead end: the
 * person wants the cheaper plan, and the only way to it is to remove care profiles, which
 * lives on a different page behind a different menu. So the choosing happens here, next to
 * the reason for it, and the switch is offered the moment the numbers work.
 *
 * Deleting a care profile is not undoable and takes its documents, medications, circle
 * access and LunaTag with it, so each one is confirmed on its own. Nothing is batched: a
 * single "delete 3 profiles" button is how somebody removes the wrong parent.
 */
export function DowngradeBlockedDialog({
  details,
  targetPlan,
  targetPlanName,
  onContinue,
  onClose,
  isSwitching = false,
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const { data: profiles = [], isLoading } = useGetProfilesQuery();
  const [deleteProfile, { isLoading: isDeleting }] = useDeleteProfileMutation();
  const [confirming, setConfirming] = useState<string | null>(null);

  const allowed = details.limit ?? 0;
  const held = profiles.length;
  const surplus = Math.max(0, held - allowed);
  const fits = surplus === 0;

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

  async function remove(profileId: string, name: string) {
    try {
      await deleteProfile(profileId).unwrap();
      toast.success(`${name} was deleted.`);
      setConfirming(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not delete this care profile.'));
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
        aria-labelledby="downgrade-blocked-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="border-b border-[#E2E8E4] px-5 py-4 sm:px-6">
          <h2 id="downgrade-blocked-title" className="text-xl font-semibold text-[#1A2E22]">
            {targetPlanName} holds fewer care profiles
          </h2>
          {/* The server's own sentence, not a second copy written here. It already counts
              correctly and it is the one the API returns to anything else that asks. */}
          <p className="mt-1 text-sm leading-6 text-[#6C8175]">{details.message}</p>
        </div>

        <div className="px-5 py-4 sm:px-6">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-[#1A2E22]">Your care profiles</p>
            <p className="text-sm text-[#6C8175]" aria-live="polite">
              {held} of {allowed} allowed
            </p>
          </div>

          {isLoading ? (
            <p className="mt-3 text-sm text-[#5C6D5F]">Loading your care profiles...</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {profiles.map((profile) => (
                <li key={profile.id} className="rounded-xl border border-[#E1EAE4] bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[#1A2E22]">{profile.fullName}</span>
                      {profile.relationship ? (
                        <span className="block text-xs text-[#789087]">{profile.relationship}</span>
                      ) : null}
                    </span>
                    {confirming === profile.id ? null : (
                      <button
                        type="button"
                        onClick={() => setConfirming(profile.id)}
                        disabled={isDeleting}
                        className="shrink-0 rounded-md border border-[#E8B8AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#C45C4A] transition hover:bg-[#FFF0ED] disabled:opacity-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>

                  {confirming === profile.id ? (
                    <div className="mt-3 rounded-lg border border-[#E8B8AE] bg-[#FDF4F2] p-3">
                      <p className="text-sm font-semibold text-[#9B4336]">
                        Delete {profile.fullName} permanently?
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[#8A5047]">
                        Their documents, medications, appointments, Care Circle access and LunaTag are removed and
                        cannot be recovered.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void remove(profile.id, profile.fullName)}
                          disabled={isDeleting}
                          className="rounded-md bg-[#C45C4A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#AD4E3E] disabled:opacity-60"
                        >
                          {isDeleting ? 'Deleting...' : 'Yes, delete permanently'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirming(null)}
                          className="rounded-md border border-[#DCE4DE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A2E22]"
                        >
                          Keep it
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-xs leading-5 text-[#789087]">
            {fits
              ? `You can switch to ${targetPlanName} now.`
              : `Delete ${surplus} more care profile${surplus === 1 ? '' : 's'} to switch to ${targetPlanName}.`}
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E2E8E4] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DCE4DE] px-4 py-2 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F5F8F6]"
          >
            Keep my current plan
          </button>
          <button
            type="button"
            onClick={onContinue}
            disabled={!fits || isSwitching}
            data-testid="downgrade-continue"
            className="rounded-lg bg-[#108135] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSwitching ? 'Switching...' : `Switch to ${targetPlanName}`}
          </button>
        </div>
        <span className="sr-only" data-testid="downgrade-target">{targetPlan}</span>
      </div>
    </div>
  );
}
