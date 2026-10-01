import { Injectable, Logger } from '@nestjs/common';
import { getEnvironment } from '../../config/environment';
import { UserPlan } from '../users/entities/user.enums';
import { StripeClient } from '../subscriptions/stripe.client';

export type PlanPriceReconciliation = {
  /** The Stripe price id that will actually be charged, or null if none is configured. */
  priceId: string | null;
  /** What Stripe will charge, in major units. Null when Stripe is unreachable or unconfigured. */
  stripeAmount: number | null;
  currency: string | null;
  /** The value an admin typed into the plans editor. */
  displayAmount: number;
  /**
   * True when the figure shown to customers is not the figure Stripe will charge. This is the
   * whole reason this exists.
   */
  mismatch: boolean;
  /** Why it could not be checked, when it could not be. */
  note: string | null;
};

export type PlanReconciliation = {
  monthly: PlanPriceReconciliation;
  annual: PlanPriceReconciliation;
};

/**
 * Compares the prices an admin can edit against the prices Stripe will actually bill.
 *
 * The plans editor writes `monthly_price` and `annual_price`, and those drive the pricing
 * page. They do *not* drive what the customer is charged — that comes from the Stripe price
 * id in the environment, because Stripe prices are immutable and cannot be edited in place.
 *
 * So an admin can change a price in the console, see the website update, and bill every new
 * customer the old amount indefinitely. Nothing in the product surfaced that. This turns a
 * silent divergence into something the console can show.
 *
 * Deliberately read-only. Writing the display price back from Stripe would be worse: the
 * editable field would silently revert, and an admin preparing a price change ahead of
 * creating the new Stripe price would lose their work.
 */
@Injectable()
export class StripePriceReconciler {
  private readonly logger = new Logger(StripePriceReconciler.name);

  constructor(private readonly stripe: StripeClient) {}

  private priceIdsFor(plan: UserPlan): { monthly: string; annual: string } {
    const env = getEnvironment();

    switch (plan) {
      case UserPlan.SOLO:
        return { monthly: env.stripeSoloMonthlyPriceId, annual: env.stripeSoloAnnualPriceId };
      case UserPlan.DUO:
        return { monthly: env.stripeDuoMonthlyPriceId, annual: env.stripeDuoAnnualPriceId };
      case UserPlan.FAMILY:
        return { monthly: env.stripeFamilyMonthlyPriceId, annual: env.stripeFamilyAnnualPriceId };
      default:
        return { monthly: '', annual: '' };
    }
  }

  /**
   * Resolves every configured price in one pass.
   *
   * Prices are fetched once per call and shared across plans rather than per plan, because
   * the admin plans screen renders all of them together and six serial round trips to Stripe
   * would be visible.
   */
  async reconcile(
    plans: { key: UserPlan; monthlyPrice: number; annualPrice: number }[],
  ): Promise<Record<string, PlanReconciliation>> {
    const amounts = new Map<string, { amount: number; currency: string }>();
    const configured = plans.flatMap((plan) => {
      const ids = this.priceIdsFor(plan.key);
      return [ids.monthly, ids.annual].filter(Boolean);
    });

    let unavailable: string | null = null;

    if (!this.stripe.isConfigured()) {
      unavailable = 'Stripe is not configured in this environment.';
    } else {
      await Promise.all(
        Array.from(new Set(configured)).map(async (priceId) => {
          try {
            const price = await this.stripe.client.prices.retrieve(priceId);
            if (typeof price.unit_amount === 'number') {
              // Stripe works in minor units; the editor works in major ones.
              amounts.set(priceId, { amount: price.unit_amount / 100, currency: price.currency });
            }
          } catch (error) {
            // One bad id must not blank the whole screen — it is reported against its own
            // row instead, which is more useful than a global failure anyway.
            this.logger.warn(`Could not read Stripe price ${priceId}: ${(error as Error).message}`);
          }
        }),
      );
    }

    const result: Record<string, PlanReconciliation> = {};

    for (const plan of plans) {
      const ids = this.priceIdsFor(plan.key);
      result[plan.key] = {
        monthly: this.compare(ids.monthly, plan.monthlyPrice, amounts, unavailable),
        annual: this.compare(ids.annual, plan.annualPrice, amounts, unavailable),
      };
    }

    return result;
  }

  private compare(
    priceId: string,
    displayAmount: number,
    amounts: Map<string, { amount: number; currency: string }>,
    unavailable: string | null,
  ): PlanPriceReconciliation {
    if (!priceId) {
      return {
        priceId: null,
        stripeAmount: null,
        currency: null,
        displayAmount,
        // Not flagged as a mismatch: the free plan and any unconfigured environment land
        // here, and marking those red would train admins to ignore the warning.
        mismatch: false,
        note: 'No Stripe price is configured, so this plan cannot be purchased.',
      };
    }

    if (unavailable) {
      return { priceId, stripeAmount: null, currency: null, displayAmount, mismatch: false, note: unavailable };
    }

    const live = amounts.get(priceId);
    if (!live) {
      return {
        priceId,
        stripeAmount: null,
        currency: null,
        displayAmount,
        mismatch: false,
        note: 'This price id could not be read from Stripe. Check that it exists in the current mode.',
      };
    }

    // Compared in minor units to avoid a float comparison deciding 9.99 !== 9.99.
    const mismatch = Math.round(live.amount * 100) !== Math.round(displayAmount * 100);

    return {
      priceId,
      stripeAmount: live.amount,
      currency: live.currency,
      displayAmount,
      mismatch,
      note: mismatch
        ? 'The website shows a different price from the one Stripe will charge. Stripe prices cannot be edited — create a new price and update the environment variable.'
        : null,
    };
  }
}
