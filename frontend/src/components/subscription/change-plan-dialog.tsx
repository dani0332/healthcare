'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { FALLBACK_SUBSCRIPTION_PLANS, getCheckoutHref, getPlanPrice, maxAnnualSavingPercent } from '@/lib/subscription';
import { useChangePlanMutation, useGetSubscriptionPlansQuery } from '@/store/api/subscriptionApi';
import { DowngradePlannerDialog } from './downgrade-planner-dialog';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';

type Props = {
  open: boolean;
  onClose: () => void;
  currentPlan: SubscriptionPlanKey | null;
  currentBilling: BillingPeriod | null;
  /**
   * Whether this account already has a subscription in Stripe.
   *
   * It decides which of two genuinely different operations a click performs: moving the
   * existing subscription onto another price, or buying a first one. Sending an existing
   * subscriber to checkout creates a *second* subscription beside the first, which keeps
   * billing — so this is not a cosmetic distinction.
   */
  hasSubscription?: boolean;
};

/**
 * Comparing and choosing a plan without leaving the app.
 *
 * "Change plan" used to be a link to `/pricing` — the public marketing page. Someone
 * managing their subscription from Settings was dropped onto the sales site, outside the
 * application, with the navigation gone and no way back to where they were.
 *
 * Plans are compared here. Picking one goes to the in-app checkout, which runs Stripe
 * embedded rather than redirecting to Stripe's own hosted page, so the only thing that ever
 * leaves Welluna is the card form itself — and that is inside an iframe on a Welluna page.
 */
/**
 * Which way a plan change goes, mirroring `planRank` on the server.
 *
 * Only used to decide which dialog to open; the server decides what is actually allowed and
 * refuses a downgrade sent through the upgrade path. Keeping the order here as data rather
 * than as a comparison of prices means a change to the plans does not quietly reverse it.
 */
const PLAN_ORDER: SubscriptionPlanKey[] = ['essential', 'solo', 'duo', 'family'];

function isDowngradeFrom(current: SubscriptionPlanKey | null, target: SubscriptionPlanKey) {
  if (!current) return false;
  return PLAN_ORDER.indexOf(target) < PLAN_ORDER.indexOf(current);
}

export function ChangePlanDialog({ open, onClose, currentPlan, currentBilling, hasSubscription = false }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [billing, setBilling] = useState<BillingPeriod>(currentBilling ?? 'annual');
  const { data } = useGetSubscriptionPlansQuery(undefined, { skip: !open });
  const [changePlan, { isLoading: isSwitching }] = useChangePlanMutation();
  /**
   * The smaller plan somebody has asked for, which opens the planner rather than switching.
   *
   * Going down is a different operation from going up: it waits for the end of the period
   * already paid for, and it needs the owner to say what stays active when it arrives.
   */
  const [downgrading, setDowngrading] = useState<{ plan: Exclude<SubscriptionPlanKey, 'essential'>; name: string } | null>(null);

  const plans = data && data.length > 0 ? data : FALLBACK_SUBSCRIPTION_PLANS;
  // Read off the plans rather than written here: the badge said a flat "Save 20%",
  // which was true of Solo alone -- Duo saves 29% and Family 33%.
  const savingLabel = `Save up to ${maxAnnualSavingPercent(plans)}%`;


  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, open]);

  if (!open) return null;

  async function choosePlan(planKey: SubscriptionPlanKey, planName: string) {
    // A first purchase is a checkout. There is nothing to move yet.
    if (!hasSubscription) {
      onClose();
      router.push(getCheckoutHref(planKey, billing));
      return;
    }

    if (planKey === 'essential') return;

    /*
      Down and up are different operations.

      Up applies immediately and Stripe prorates it. Down waits for the end of the period
      already paid for — no proration, no refund, nothing lost before the day — and needs
      the owner to choose what stays active when it arrives. The server refuses a downgrade
      through `change-plan` for exactly that reason, so routing it here is not a shortcut
      past a check; it is the only way the request is accepted.
    */
    if (isDowngradeFrom(currentPlan, planKey)) {
      setDowngrading({ plan: planKey, name: planName });
      return;
    }

    try {
      await changePlan({ plan: planKey, billingPeriod: billing }).unwrap();
      toast.success(`You are now on ${planName}.`);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not change your plan.'));
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#13251D]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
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
        aria-labelledby="change-plan-title"
        className="max-h-[95vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl outline-none sm:max-w-3xl sm:rounded-3xl"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#E2E8E4] bg-white px-5 py-4 sm:px-7">
          <div>
            <h2 id="change-plan-title" className="text-2xl font-semibold text-[#1A2E22]">
              Change your plan
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#6C8175]">
              Pick the plan that fits. You stay in Welluna the whole way through.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan comparison"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE8E0] text-2xl leading-none text-[#5C6D5F] transition hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20"
          >
            ×
          </button>
        </div>

        <div className="px-5 pb-6 pt-5 sm:px-7 sm:pb-8">
          <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-sm">
            <span className={billing === 'monthly' ? 'font-medium text-[#1A2E22]' : 'text-[#5C6D5F]'}>Monthly</span>
            <button
              type="button"
              onClick={() => setBilling((value) => (value === 'annual' ? 'monthly' : 'annual'))}
              className={`relative h-6 w-10 rounded-full transition ${billing === 'annual' ? 'bg-[#108135]' : 'bg-[#D8CEC2]'}`}
              aria-label="Toggle billing period"
            >
              <span
                className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition ${
                  billing === 'annual' ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
            <span className={billing === 'annual' ? 'font-semibold text-[#1A2E22]' : 'text-[#5C6D5F]'}>
              Annual <span className="ml-1 rounded-[2px] bg-[#EBF4EE] px-1.5 py-0.5 text-[10px] text-[#2D6A4F]">{savingLabel}</span>
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = plan.key === currentPlan && (currentBilling === null || billing === currentBilling);
              const price = getPlanPrice(plan, billing);

              return (
                <article
                  key={plan.key}
                  className={`flex flex-col rounded-xl border p-4 sm:p-5 ${
                    isCurrent ? 'border-[#108135] bg-[#F6FBF8]' : 'border-[#E1EAE4] bg-white'
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-[#1E2E28]">{plan.name}</h3>
                      {isCurrent ? (
                        <span className="rounded-md bg-[#EBF4EE] px-2 py-0.5 text-[11px] font-semibold text-[#2D6A4F]">
                          Current plan
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm leading-5 text-[#778E88]">{plan.tagline}</p>
                    <p className="mt-3 text-2xl font-semibold text-[#1A2E22]">
                      ${price}
                      <span className="text-sm font-normal text-[#778E88]">/mo</span>
                    </p>
                    {/* The yearly total in full, on both toggles. A monthly figure beside
                        the word "annually" is the price of one twelfth of what is charged,
                        and leaving the total off is the kind of omission a reader is
                        entitled to call deceptive. */}
                    <p className="mt-0.5 text-xs text-[#789087]">
                      {billing === 'annual'
                        ? `billed annually · Total $${plan.annual_total.toFixed(2)}/year`
                        : `billed monthly · Total $${(plan.monthly_price * 12).toFixed(2)}/year`}
                    </p>

                    <ul className="mt-4 space-y-1.5 text-sm text-[#43584B]">
                      {plan.features.slice(0, 4).map((feature) => (
                        <li key={feature} className="flex gap-2">
                          <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8CBD99]" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => void choosePlan(plan.key, plan.name)}
                    disabled={isCurrent || isSwitching}
                    className={`mt-5 inline-flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition disabled:cursor-not-allowed ${
                      isCurrent
                        ? 'border border-[#B8D9C2] bg-white text-[#2D6A4F] opacity-70'
                        : 'bg-[#108135] text-white hover:bg-[#0D6D2D]'
                    }`}
                  >
                    {isCurrent ? 'Your current plan' : isSwitching ? 'Switching...' : `Switch to ${plan.name}`}
                  </button>
                </article>
              );
            })}
          </div>

          <p className="mt-5 text-xs leading-5 text-[#789087]">
            Billing is handled securely by Stripe.{' '}
            {hasSubscription
              ? 'Changing plan adjusts the subscription you already have, and Stripe prorates the difference.'
              : 'Choosing a plan takes you to checkout inside Welluna, where payment details can be added or updated.'}
          </p>
        </div>
      </div>

      {downgrading ? (
        <DowngradePlannerDialog
          plan={downgrading.plan}
          planName={downgrading.name}
          billingPeriod={billing}
          onClose={() => setDowngrading(null)}
          onScheduled={() => {
            setDowngrading(null);
            onClose();
          }}
        />
      ) : null}
    </div>
  );
}
