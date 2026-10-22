'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { usePlanLimit } from '@/components/subscription/plan-limit-dialog';
import { getApiErrorMessage } from '@/lib/api-client';
import { escapePrintableHtml, openPrintablePdf } from '@/lib/pdf-export';
import { authRoutes, profileRoutes, reportRoutes } from '@/lib/routes';
import { useDeleteProfileMutation } from '@/store/api/profilesApi';
import {
  useCancelSubscriptionMutation,
  useGetCurrentSubscriptionQuery,
  useGetPlanUsageQuery,
  useGetSubscriptionPlansQuery,
} from '@/store/api/subscriptionApi';
import { formatDisplayDate } from '@/lib/date';
import { FALLBACK_SUBSCRIPTION_PLANS, getPlan, PLAN_COLORS } from '@/lib/subscription';
import { useExportMyDataMutation, useUpdateMeMutation } from '@/store/api/usersApi';
import type { AuthUser } from '@/types/auth';
import type { CareProfile } from '@/types/profiles';
import type { SubscriptionPlanKey, SubscriptionStatus } from '@/types/subscription';

const cardClass = 'overflow-hidden rounded-xl border border-[#DDE7E1] bg-white';
const headerClass = 'border-b border-[#E7EEE9] bg-[#F4F6F5] px-5 py-3 text-base font-bold text-[#263A30]';
const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#108135] px-4 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60';
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#108135] px-4 text-sm font-semibold text-[#108135] transition hover:bg-[#F3F8F4] disabled:cursor-not-allowed disabled:opacity-60';

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 10 ? kb.toFixed(0) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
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
export function CareProfilesCard({ user, profiles }: { user: AuthUser | null; profiles: CareProfile[] }) {
  const { data: planUsage } = useGetPlanUsageQuery();
  const { handle: handlePlanLimit } = usePlanLimit();
  const [deleteProfile, deleteState] = useDeleteProfileMutation();
  const [pendingDelete, setPendingDelete] = useState<CareProfile | null>(null);
  const [confirmation, setConfirmation] = useState('');

  const maxProfiles = planUsage?.limits.maxProfiles ?? null;
  const ownedCount = planUsage?.usage.profiles ?? profiles.filter((profile) => profile.ownerId === user?.id).length;
  const atLimit = planUsage?.enforced === true && maxProfiles !== null && ownedCount >= maxProfiles;

  const confirmationMatches =
    pendingDelete !== null &&
    confirmation.trim().replace(/\s+/g, ' ').toLowerCase() ===
      pendingDelete.fullName.trim().replace(/\s+/g, ' ').toLowerCase();

  const handleAdd = (event: React.MouseEvent) => {
    if (!atLimit) return;
    event.preventDefault();

    // Shaped like the server's refusal so the upgrade dialog renders identically whether
    // the limit was caught here or on submit.
    handlePlanLimit({
      data: {
        code: 'plan_limit_reached',
        feature: 'profiles',
        limit: maxProfiles,
        current: ownedCount,
        message: `Your plan includes ${maxProfiles} care profile${maxProfiles === 1 ? '' : 's'}. Upgrade to add another.`,
      },
    });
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
    <section className={cardClass}>
      <div className={headerClass}>Care profiles</div>
      <div className="px-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#43584B]">
            {maxProfiles === null ? (
              <>
                {ownedCount} profile{ownedCount === 1 ? '' : 's'}
              </>
            ) : (
              <>
                {ownedCount} of {maxProfiles} profile{maxProfiles === 1 ? '' : 's'} used
              </>
            )}
          </p>
          <Link href={profileRoutes.create} onClick={handleAdd} className={secondaryButtonClass}>
            Add new care profile
          </Link>
        </div>

        {profiles.length ? (
          <ul className="mt-4 divide-y divide-[#E7EEE9]">
            {profiles.map((profile) => {
              const isOwner = profile.ownerId === user?.id;
              return (
                <li key={profile.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <span className="block text-sm font-semibold text-[#263A30]">{profile.fullName}</span>
                    {isOwner ? null : <span className="text-xs text-[#789087]">Shared with you</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    {isOwner ? (
                      <>
                        <Link
                          href={profileRoutes.edit(profile.id)}
                          className="text-xs font-semibold text-[#108135] underline-offset-2 hover:underline"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          disabled={deleteState.isLoading}
                          onClick={() => {
                            setPendingDelete(profile);
                            setConfirmation('');
                          }}
                          className="text-xs font-semibold text-[#9B4336] underline-offset-2 hover:underline disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </>
                    ) : (
                      <Link
                        href={profileRoutes.detail(profile.id)}
                        className="text-xs font-semibold text-[#108135] underline-offset-2 hover:underline"
                      >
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
      format: formatBytes,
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

/** The audit log and the data export: the two ways to see what is on record. */
export function RecordsCard() {
  const [exportMyData, exportState] = useExportMyDataMutation();

  const handleExport = async () => {
    try {
      const data = await exportMyData().unwrap();
      const opened = openPrintablePdf({
        title: 'Welluna data export',
        heading: 'Welluna data export',
        meta: `Generated ${new Date().toLocaleString()}`,
        bodyHtml: `<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.55 Consolas,Monaco,monospace;border:1px solid #e8e0d8;background:#fbf8f4;padding:14px;">${escapePrintableHtml(
          JSON.stringify(data, null, 2),
        )}</pre>`,
      });
      if (!opened) throw new Error('Please allow pop-ups for this site to export your data PDF.');
      toast.success('Your data export PDF is ready.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not export your data. Please try again.'));
    }
  };

  return (
    <section className={cardClass}>
      <div className={headerClass}>Your records</div>
      <div className="divide-y divide-[#E7EEE9]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#263A30]">Audit log</p>
            <p className="mt-1 text-xs leading-5 text-[#789087]">
              Every action taken in your account: what was viewed, changed, and deleted.
            </p>
          </div>
          <Link href={authRoutes.auditLog} className={secondaryButtonClass}>
            View audit log
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#263A30]">Export your data</p>
            <p className="mt-1 text-xs leading-5 text-[#789087]">
              A PDF of your account and the profiles you own. Passwords, authentication secrets, and
              session tokens are never included.
            </p>
          </div>
          <button type="button" disabled={exportState.isLoading} onClick={() => void handleExport()} className={secondaryButtonClass}>
            {exportState.isLoading ? 'Preparing...' : 'Export data'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#263A30]">Printable health report</p>
            <p className="mt-1 text-xs leading-5 text-[#789087]">A summary to take to an appointment.</p>
          </div>
          <Link href={reportRoutes.list} className={secondaryButtonClass}>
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
  active: 'bg-[#E8F3EB] text-[#108135]',
  trialing: 'bg-[#FEF7E8] text-[#9b6a18]',
  past_due: 'bg-[#FDF1EF] text-[#9B4336]',
  canceled: 'bg-[#F3F6F4] text-[#5C6D5F]',
  unpaid: 'bg-[#FDF1EF] text-[#9B4336]',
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
export function SubscriptionCard({ user }: { user: AuthUser | null }) {
  const { data: subscription, isLoading } = useGetCurrentSubscriptionQuery();
  const { data: remotePlans } = useGetSubscriptionPlansQuery();
  const [cancelSubscription, cancelState] = useCancelSubscriptionMutation();
  const [pendingCancel, setPendingCancel] = useState(false);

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
                <span className={`rounded-md px-2 py-1 text-xs font-semibold ${statusTone[status]}`}>
                  {statusLabel[status]}
                </span>
              </div>

              <p className="mt-3 text-sm text-[#43584B]">{plan.features.slice(0, 3).join(' · ')}</p>

              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex gap-2">
                  <dt className="text-[#789087]">Price</dt>
                  <dd className="font-medium text-[#263A30]">
                    {isFreePlan
                      ? 'Free forever'
                      : price !== null
                        ? `$${price}/mo, billed ${subscription?.billing_period}`
                        : 'Not set'}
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
              <Link href="/pricing" className={primaryButtonClass}>
                {isFreePlan ? 'Choose a plan' : 'Change plan'}
              </Link>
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

          <p className="border-t border-[#E7EEE9] px-5 py-3 text-xs leading-5 text-[#789087]">
            {isFreePlan
              ? 'Choosing a paid plan is where card details are entered — nothing is needed until then. Billing is handled by Stripe.'
              : 'Billing is handled securely by Stripe. Changing plan takes you through checkout, where payment details can be updated.'}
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
    </section>
  );
}
