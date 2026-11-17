'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ChangePlanDialog } from '@/components/subscription/change-plan-dialog';
import { useAddProfileGate } from '@/components/profiles/add-profile-gate';
import { useAccountRole } from '@/lib/use-account-role';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, profileRoutes, reportRoutes } from '@/lib/routes';
import { useDeleteProfileMutation } from '@/store/api/profilesApi';
import {
  useCancelPendingDowngradeMutation,
  useCancelSubscriptionMutation,
  useGetCurrentSubscriptionQuery,
  useGetPlanUsageQuery,
  useGetSubscriptionPlansQuery,
} from '@/store/api/subscriptionApi';
import { formatDisplayDate } from '@/lib/date';
import { FALLBACK_SUBSCRIPTION_PLANS, getPlan, PLAN_COLORS } from '@/lib/subscription';
import { useUpdateMeMutation } from '@/store/api/usersApi';
import type { AuthUser } from '@/types/auth';
import type { CareProfile } from '@/types/profiles';
import type { SubscriptionPlanKey, SubscriptionStatus } from '@/types/subscription';

const cardClass = 'overflow-hidden rounded-xl border border-[#DDE7E1] bg-white';
const headerClass = 'border-b border-[#E7EEE9] bg-[#F4F6F5] px-5 py-3 text-base font-bold text-[#263A30]';
const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#108135] px-4 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#108135] px-4 text-sm font-semibold text-[#108135] transition hover:bg-[#F3F8F4] disabled:cursor-not-allowed disabled:opacity-60';
const recordActionClass = `${secondaryButtonClass} w-full shrink-0 self-end sm:w-[148px]`;

function formatStorage(bytes: number) {
  const megabytes = Math.max(0, bytes) / (1024 * 1024);
  const formatted = megabytes < 10 ? megabytes.toFixed(1) : megabytes.toFixed(0);
  return `${formatted} MB`;
}

/** Your display name. The only account field that can be edited here. */
export function DisplayNameCard({ user }: { user: AuthUser | null }) {
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [updateMe, state] = useUpdateMeMutation();

  useEffect(() => setFullName(user?.fullName ?? ''), [user?.fullName]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await updateMe({ fullName: fullName.trim() }).unwrap();
      toast.success('Name updated.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update your name.'));
    }
  };

  return (
    <section className={cardClass}>
      <div className={headerClass}>Your details</div>
      <form onSubmit={submit} className="space-y-4 px-5 py-5">
        <div>
          <label htmlFor="settings-name" className="mb-1.5 block text-sm font-medium text-[#43584B]">
            Display name
          </label>
          <input
            id="settings-name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Your full name"
            className="h-11 w-full rounded-lg border border-[#DDE7E1] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
          />
        </div>
        <div>
          <label htmlFor="settings-email" className="mb-1.5 block text-sm font-medium text-[#43584B]">
            Email address
          </label>
          <input
            id="settings-email"
            value={user?.email ?? ''}
            disabled
            className="h-11 w-full cursor-not-allowed rounded-lg border border-[#DDE7E1] bg-[#F6FAF7] px-3 text-sm text-[#1A2E22] opacity-70"
          />
          <p className="mt-1.5 text-xs text-[#789087]">Contact support to change your email address.</p>
        </div>
        <button
          type="submit"
          disabled={state.isLoading || fullName.trim() === (user?.fullName ?? '').trim()}
          className={primaryButtonClass}
        >
          {state.isLoading ? 'Saving...' : 'Save name'}
        </button>
      </form>
    </section>
  );
}

/**
 * Care profiles, and adding one.
 *
 * The add button checks the plan allowance before navigating. Letting the user fill in a
 * whole profile form and refusing it on submit is the version of this that wastes their
 * time, and the plan limit is knowable before they start.
 */
/** A secondary action: visible button, not a text link. */
const profileActionClass =
  'inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#DDE7E1] bg-white px-3 text-xs font-semibold text-[#108135] transition hover:border-[#8CBD99] hover:bg-[#F3F8F4] focus:outline-none focus:ring-2 focus:ring-[#108135]/20';

/** Destructive, and clearly distinguishable from Edit before it is clicked. */
const profileDestructiveClass =
  'inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E4B4AD] bg-white px-3 text-xs font-semibold text-[#9B4336] transition hover:border-[#D7B8B2] hover:bg-[#FDF4F2] focus:outline-none focus:ring-2 focus:ring-[#9B4336]/20 disabled:cursor-not-allowed disabled:opacity-50';

function PencilIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z" strokeLinejoin="round" />
      <path d="m14.5 7.5 2 2" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CareProfilesCard({ user, profiles }: { user: AuthUser | null; profiles: CareProfile[] }) {
  const { data: planUsage } = useGetPlanUsageQuery();
  const [deleteProfile, deleteState] = useDeleteProfileMutation();
  const [pendingDelete, setPendingDelete] = useState<CareProfile | null>(null);
  const [confirmation, setConfirmation] = useState('');

  const { atLimit, limit: maxProfiles, current: gateCount, blockIfAtLimit } = useAddProfileGate();
  // A caregiver is on the account holder's plan. The allowance, and the button that spends
  // it, belong to whoever pays -- showing them here offered a caregiver something the
  // server would refuse and implied they had a plan of their own.
  const { isCaregiver } = useAccountRole();
  const ownedCount = planUsage?.usage.profiles ?? gateCount;
  // An account can sit above its allowance — a plan downgrade does not delete anyone's
  // records — so "2 of 1" is accurate rather than a miscount, and says so plainly.
  const overLimit = maxProfiles !== null && ownedCount > maxProfiles;

  const confirmationMatches =
    pendingDelete !== null &&
    confirmation.trim().replace(/\s+/g, ' ').toLowerCase() ===
      pendingDelete.fullName.trim().replace(/\s+/g, ' ').toLowerCase();

  const handleAdd = (event: React.MouseEvent) => {
    if (blockIfAtLimit()) event.preventDefault();
  };

  const confirmDelete = async () => {
    if (!pendingDelete || !confirmationMatches) return;
    try {
      await deleteProfile(pendingDelete.id).unwrap();
      toast.success(`${pendingDelete.fullName} and its associated data were deleted.`);
      setPendingDelete(null);
      setConfirmation('');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not delete this care profile.'));
    }
  };

  return (
    // No forced height: with one or two profiles it left a gap at the foot of the card.
    <section className={cardClass}>
      <div className={headerClass}>Care profiles</div>
      <div className="px-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isCaregiver ? (
            <p className="text-sm text-[#43584B]">
              Shared with you by the account holder.
            </p>
          ) : (
          <p className="text-sm text-[#43584B]">
            {maxProfiles === null ? (
              <>
                {ownedCount} profile{ownedCount === 1 ? '' : 's'}
              </>
            ) : (
              <>
                {ownedCount} of {maxProfiles} profile{maxProfiles === 1 ? '' : 's'} used
                {overLimit ? (
                  <span className="ml-2 rounded-md bg-[#FEF7E8] px-2 py-0.5 text-xs font-semibold text-[#9b6a18]">
                    Over your plan allowance
                  </span>
                ) : null}
              </>
            )}
          </p>
          )}
          {isCaregiver ? null : (
            <Link href={profileRoutes.create} onClick={handleAdd} className={secondaryButtonClass}>
              Add new care profile
            </Link>
          )}
        </div>

        {/* Cards rather than list rows, and real buttons rather than underlined text.
            "Edit" and "Delete" read as prose when they are links, and a destructive action
            that looks like body copy is one somebody clicks by accident. */}
        {profiles.length ? (
          <ul className="mt-4 space-y-3">
            {profiles.map((profile) => {
              const isOwner = profile.ownerId === user?.id;
              const initials = profile.fullName
                .split(/\s+/)
                .map((part) => part[0])
                .filter(Boolean)
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <li
                  key={profile.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDE7E1] bg-white p-3 transition hover:border-[#B8D9C2] sm:p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {profile.photoUrl ? (
                      <img src={profile.photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F3EB] text-sm font-semibold text-[#108135]"
                      >
                        {initials || '?'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[#263A30]">{profile.fullName}</span>
                      <span className="text-xs text-[#789087]">{isOwner ? 'You manage this profile' : 'Shared with you'}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isOwner ? (
                      <>
                        <Link href={profileRoutes.edit(profile.id)} className={profileActionClass}>
                          <PencilIcon />
                          Edit
                        </Link>
                        <button
                          type="button"
                          disabled={deleteState.isLoading}
                          onClick={() => {
                            setPendingDelete(profile);
                            setConfirmation('');
                          }}
                          className={profileDestructiveClass}
                        >
                          <TrashIcon />
                          Delete
                        </button>
                      </>
                    ) : (
                      <Link href={profileRoutes.detail(profile.id)} className={profileActionClass}>
                        View
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-[#DDE7E1] bg-[#FBFDFC] px-4 py-5 text-sm text-[#789087]">
            No care profiles yet.
          </p>
        )}
      </div>

      {pendingDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/45 p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void confirmDelete();
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-profile-title"
            className="w-full max-w-lg rounded-2xl border border-[#DDE7E1] bg-white p-6 shadow-2xl"
          >
            <h2 id="delete-profile-title" className="text-xl font-bold text-[#1A2E22]">
              Delete {pendingDelete.fullName}?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#5C6D5F]">
              This permanently deletes this care profile and its associated data — medications,
              appointments, vitals, and documents. Type the profile name to confirm.
            </p>
            <label htmlFor="delete-profile-confirmation" className="mt-5 block text-sm font-semibold text-[#2D4A38]">
              Type &ldquo;{pendingDelete.fullName}&rdquo;
            </label>
            <input
              id="delete-profile-confirmation"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoFocus
              className="mt-2 h-11 w-full rounded-lg border border-[#DDE7E1] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            />
            {confirmation && !confirmationMatches ? (
              <p className="mt-2 text-xs font-medium text-[#9B4336]">Profile name does not match.</p>
            ) : null}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  if (deleteState.isLoading) return;
                  setPendingDelete(null);
                  setConfirmation('');
                }}
                disabled={deleteState.isLoading}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DDE7E1] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F6FAF7] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!confirmationMatches || deleteState.isLoading}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#9B4336] px-5 text-sm font-semibold text-white transition hover:bg-[#7A3D32] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteState.isLoading ? 'Deleting...' : 'Delete profile'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}

/** What the plan allows against what is used. */
export function PlanUsageCard() {
  const { data: planUsage, isLoading } = useGetPlanUsageQuery();

  if (isLoading || !planUsage) {
    return (
      <section className={cardClass}>
        <div className={headerClass}>Plan usage</div>
        <p className="px-5 py-5 text-sm text-[#789087]">Loading usage...</p>
      </section>
    );
  }

  const rows = [
    { label: 'Care profiles', used: planUsage.usage.profiles, limit: planUsage.limits.maxProfiles, format: String },
    { label: 'Medications', used: planUsage.usage.medications, limit: null, format: String },
    { label: 'Documents', used: planUsage.usage.documents, limit: null, format: String },
    {
      label: 'Storage',
      used: planUsage.usage.storageBytes,
      limit: planUsage.limits.storageBytes,
      format: formatStorage,
    },
  ];

  return (
    <section className={cardClass}>
      <div className={headerClass}>Plan usage</div>
      <div className="divide-y divide-[#E7EEE9]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
            <span className="text-[#43584B]">{row.label}</span>
            <span className="font-medium text-[#263A30]">
              {row.format(row.used)}
              {row.limit !== null ? <span className="text-[#789087]"> of {row.format(row.limit)}</span> : null}
            </span>
          </div>
        ))}
      </div>
      {planUsage.enforced ? null : (
        // Saying so matters: without it the numbers read as hard caps, and support would
        // be told a limit blocked something that nothing is currently blocking.
        <p className="border-t border-[#E7EEE9] px-5 py-3 text-xs text-[#789087]">
          Plan limits are currently not enforced on this environment.
        </p>
      )}
    </section>
  );
}

/** What is on record: the audit log, and the summary to take to an appointment. */
export function RecordsCard() {
  return (
    // No forced height: with one row fewer it would read as a gap at the foot of the card.
    <section className={cardClass}>
      <div className={headerClass}>Your records</div>
      <div className="divide-y divide-[#E7EEE9]">
        <div className="flex flex-col items-start gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#263A30]">Audit log</p>
            <p className="mt-1 text-xs leading-5 text-[#789087]">
              Every action taken in your account: what was viewed, changed, and deleted.
            </p>
          </div>
          <Link href={authRoutes.auditLog} className={recordActionClass}>
            View audit log
          </Link>
        </div>

        <div className="flex flex-col items-start gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#263A30]">Printable health report</p>
            <p className="mt-1 text-xs leading-5 text-[#789087]">A summary to take to an appointment.</p>
          </div>
          <Link href={reportRoutes.list} className={recordActionClass}>
            Open report
          </Link>
        </div>
      </div>
    </section>
  );
}

const statusLabel: Record<SubscriptionStatus, string> = {
  active: 'Active',
  trialing: 'Free trial',
  past_due: 'Payment overdue',
  canceled: 'Cancelled',
  unpaid: 'Unpaid',
};

const statusTone: Record<SubscriptionStatus, string> = {
  active: 'border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]',
  trialing: 'border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]',
  past_due: 'border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]',
  canceled: 'border border-[#DCE4DE] bg-[#F5F8F6] text-[#5C6D5F]',
  unpaid: 'border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]',
};

/**
 * The subscription: which plan, what state it is in, what happens next, and how to change
 * it.
 *
 * This replaces two panels that each told part of the story. The card in the current layout
 * showed the plan name and a cancel button; the panel below it, under the "Old Layout"
 * heading, was the only place that showed the price, the billing period, the next billing
 * date, and whether a cancellation was already scheduled. All of it belongs in one place,
 * because "what am I paying and when" is a single question.
 */
/**
 * What a caregiver sees where the Subscription card would be.
 *
 * Not nothing: an empty space where other people have a subscription reads as something
 * failing to load. This says why there is no plan here and who to ask, and offers no
 * control, because there is none they are allowed to use.
 */
export function CoveredByAccountHolderCard() {
  return (
    <section className={cardClass}>
      <div className={headerClass}>Subscription</div>
      <div className="px-5 py-5">
        <p className="text-sm leading-6 text-[#43584B]">
          You are part of a care circle, so your access is included in the account holder&apos;s
          plan. There is nothing to pay and nothing to set up.
        </p>
        <p className="mt-2 text-sm leading-6 text-[#789087]">
          Billing and plan changes are handled by whoever invited you.
        </p>
      </div>
    </section>
  );
}

export function SubscriptionCard({ user }: { user: AuthUser | null }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: subscription, isLoading } = useGetCurrentSubscriptionQuery();
  const { data: remotePlans } = useGetSubscriptionPlansQuery();
  const [cancelSubscription, cancelState] = useCancelSubscriptionMutation();
  const [pendingCancel, setPendingCancel] = useState(false);
  const [cancelPendingDowngrade, cancelDowngradeState] = useCancelPendingDowngradeMutation();
  const [planDialogOpen, setPlanDialogOpen] = useState(false);

  /**
   * `?plans=open` opens the plan comparison, then takes itself back out of the URL.
   *
   * "See plans" in the plan-limit dialog used to link to `/settings#subscription`, and
   * nothing on the page carried that id, so it dropped you at the top of Settings with no
   * plans in sight. `?plans=open` fixed that and introduced a worse one: the parameter
   * stayed in the URL, so the second press of "See plans" was a navigation to the address
   * already showing. Next does nothing for that, the parameter never changed, and the
   * effect below never ran again -- which is the reported "works once, then nothing".
   *
   * Consuming it is what makes it an event rather than a state. The address goes back to
   * /settings the moment the dialog opens, so the next press is a real navigation again,
   * and a reload or a shared link no longer reopens a dialog nobody asked for.
   */
  const requestedPlans = searchParams.get('plans') === 'open';
  useEffect(() => {
    if (!requestedPlans) return;

    setPlanDialogOpen(true);

    const next = new URLSearchParams(searchParams.toString());
    next.delete('plans');
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, requestedPlans, router, searchParams]);

  const plans = remotePlans?.length ? remotePlans : FALLBACK_SUBSCRIPTION_PLANS;
  const planKey = (subscription?.plan ?? user?.plan ?? 'essential') as SubscriptionPlanKey;
  const plan = getPlan(planKey, plans);
  const status = subscription?.status ?? 'active';
  const isFreePlan = planKey === 'essential';
  const scheduledCancellation = Boolean(subscription?.cancel_at_period_end);

  const price =
    subscription?.billing_period === 'annual'
      ? plan.annual_price
      : subscription?.billing_period === 'monthly'
        ? plan.monthly_price
        : null;

  const handleCancel = async () => {
    try {
      await cancelSubscription().unwrap();
      toast.success('Cancellation scheduled for the end of the current billing period.');
      setPendingCancel(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not cancel this subscription.'));
    }
  };

  /**
   * Call off a plan change that has not happened yet.
   *
   * No confirmation step, unlike cancelling the subscription: this undoes something, and
   * the worst case is that somebody has to schedule it again.
   */
  const handleCancelDowngrade = async () => {
    try {
      await cancelPendingDowngrade().unwrap();
      toast.success('Your plan change has been cancelled.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not cancel the scheduled plan change.'));
    }
  };

  return (
    <section className={cardClass}>
      <div className={headerClass}>Subscription</div>

      {isLoading ? (
        <p className="px-5 py-5 text-sm text-[#789087]">Loading subscription...</p>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-md px-2.5 py-1 text-xs font-bold text-white"
                  style={{ backgroundColor: PLAN_COLORS[planKey] }}
                >
                  {plan.name}
                </span>
                <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${statusTone[status]}`}>
                  {statusLabel[status]}
                </span>
              </div>

              <p className="mt-3 text-sm text-[#43584B]">{plan.features.slice(0, 3).join(' · ')}</p>

              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex gap-2">
                  <dt className="text-[#789087]">Price</dt>
                  <dd className="font-medium text-[#263A30]">
                    {/* The yearly total in full. "$11.99/mo, billed annual" is the price of
                        one twelfth of what is actually charged, and leaving the real figure
                        off the one screen where somebody checks what they pay is the kind of
                        omission a reader is entitled to call deceptive. */}
                    {isFreePlan
                      ? 'Free forever'
                      : price === null
                        ? 'Not set'
                        : subscription?.billing_period === 'annual'
                          ? `$${price}/mo, billed annually · $${plan.annual_total.toFixed(2)}/year`
                          : `$${price}/mo, billed monthly · $${(plan.monthly_price * 12).toFixed(2)}/year`}
                  </dd>
                </div>
                {subscription?.trial_ends_at ? (
                  <div className="flex gap-2">
                    <dt className="text-[#789087]">Trial ends</dt>
                    <dd className="font-medium text-[#9b6a18]">{formatDisplayDate(subscription.trial_ends_at)}</dd>
                  </div>
                ) : null}
                {subscription?.next_billing_date && status !== 'trialing' ? (
                  <div className="flex gap-2">
                    <dt className="text-[#789087]">Next billing date</dt>
                    <dd className="font-medium text-[#263A30]">{formatDisplayDate(subscription.next_billing_date)}</dd>
                  </div>
                ) : null}
                {scheduledCancellation ? (
                  <div className="flex gap-2">
                    <dt className="text-[#789087]">Cancels</dt>
                    <dd className="font-medium text-[#9B4336]">
                      {subscription?.current_period_end
                        ? `Access continues through ${formatDisplayDate(subscription.current_period_end)}`
                        : 'At the end of this billing period'}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* A dialog, not a link to /pricing. That link dropped somebody managing their
                  subscription onto the public marketing site, outside the app, with the
                  navigation gone and no obvious way back. */}
              <button type="button" onClick={() => setPlanDialogOpen(true)} className={primaryButtonClass}>
                {isFreePlan ? 'Choose a plan' : 'Change plan'}
              </button>
              {isFreePlan ? null : (
                <button
                  type="button"
                  disabled={cancelState.isLoading || scheduledCancellation}
                  onClick={() => setPendingCancel(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#D7B8B2] px-4 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FEF5F4] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {scheduledCancellation ? 'Cancellation scheduled' : 'Cancel subscription'}
                </button>
              )}
            </div>
          </div>

          {/* A change already agreed, which nothing else on this page would show: the plan,
              the price, the limits and the usage all still describe the plan they are on,
              because they are still on it until the day comes. */}
          {subscription?.pending_plan ? (
            <div className="border-t border-[#E7EEE9] bg-[#FBFAF6] px-5 py-4">
              <p className="text-sm font-semibold text-[#7A6A4F]">
                Moving to {subscription.pending_plan_name ?? subscription.pending_plan} on{' '}
                {subscription.pending_plan_effective_at
                  ? new Date(subscription.pending_plan_effective_at).toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : 'the end of this billing period'}
              </p>
              <p className="mt-1 text-xs leading-5 text-[#8A7A5F]">
                Everything stays as it is until then. Care profiles over the new plan&apos;s allowance will be
                archived — readable and printable, never deleted — and Care Circle members over it will be paused.
              </p>
              <button
                type="button"
                onClick={() => void handleCancelDowngrade()}
                disabled={cancelDowngradeState.isLoading}
                data-testid="cancel-pending-downgrade"
                className="mt-3 inline-flex min-h-9 items-center justify-center rounded-lg border border-[#D8CEC2] bg-white px-3 text-xs font-semibold text-[#7A6A4F] transition hover:bg-[#F5F2EA] disabled:opacity-60"
              >
                {cancelDowngradeState.isLoading ? 'Cancelling...' : 'Cancel this change and stay on my plan'}
              </button>
            </div>
          ) : null}

          <p className="border-t border-[#E7EEE9] px-5 py-3 text-xs leading-5 text-[#789087]">
            {isFreePlan
              ? 'Choosing a paid plan is where card details are entered — nothing is needed until then. Billing is handled by Stripe.'
              : // Up and down are not the same operation and no longer read as though they
                // were: one is immediate and prorated, the other waits for the period
                // already paid for so that nothing is refunded and nothing is lost early.
                'Billing is handled securely by Stripe. Moving to a larger plan applies at once and is prorated; moving to a smaller one takes effect at the end of the period you have already paid for.'}
          </p>
        </>
      )}

      {pendingCancel ? (
        <ConfirmDialog
          title="Cancel this subscription?"
          body="Your plan stays active until the end of the current billing period, and you will not be charged again. Care records are kept either way."
          confirmLabel="Yes, cancel at period end"
          isPending={cancelState.isLoading}
          onConfirm={() => void handleCancel()}
          onCancel={() => setPendingCancel(false)}
        />
      ) : null}

      <ChangePlanDialog
        open={planDialogOpen}
        onClose={() => setPlanDialogOpen(false)}
        currentPlan={planKey}
        currentBilling={subscription?.billing_period ?? null}
        // An account that already pays moves its subscription; one that does not buys a
        // first. Only Stripe's own id can tell them apart — `plan` cannot, because a trial
        // and a paid account both report a paid plan.
        hasSubscription={Boolean(subscription?.stripe_subscription_id)}
      />
    </section>
  );
}
