import { mapSubscriptionEntity } from './subscriptions.mapper';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserPlan } from '../users/entities/user.enums';
import type { SubscriptionEntity } from './entities/subscription.entity';
import type { UserEntity } from '../users/entities/user.entity';

/**
 * Who may use the application, and who has to pay first.
 *
 * Welluna no longer offers a permanent free tier, so there is nothing to fall back to when a
 * subscription stops entitling an account. The gate is decided here, on the server, rather
 * than being re-derived from status and dates by each caller — and in particular not by the
 * browser, which is not the thing that should be holding it shut.
 */
describe('subscription access gate', () => {
  const NOW = new Date('2026-11-03T12:00:00Z');
  const user = { plan: UserPlan.SOLO, stripeCustomerId: null, stripeSubscriptionId: null } as unknown as UserEntity;

  function subscription(overrides: Partial<SubscriptionEntity>) {
    return {
      id: 'sub-1',
      plan: UserPlan.SOLO,
      status: SubscriptionStatus.ACTIVE,
      stripePriceId: null,
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      ...overrides,
    } as unknown as SubscriptionEntity;
  }

  const daysFromNow = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

  it('lets a paying account through', () => {
    const result = mapSubscriptionEntity(subscription({ status: SubscriptionStatus.ACTIVE }), user, NOW);

    expect(result.requires_payment).toBe(false);
    expect(result.access_state).toBe('active');
  });

  it('lets a trial that still has days left through', () => {
    const result = mapSubscriptionEntity(
      subscription({ status: SubscriptionStatus.TRIALING, trialEndsAt: daysFromNow(6) }),
      user,
      NOW,
    );

    expect(result.requires_payment).toBe(false);
    expect(result.access_state).toBe('trialing');
  });

  it('gates a trial whose end date has passed, even while Stripe still says trialing', () => {
    // The webhook that moves a subscription off `trialing` can be minutes or hours late, and
    // during that window the date is the more truthful signal.
    const result = mapSubscriptionEntity(
      subscription({ status: SubscriptionStatus.TRIALING, trialEndsAt: daysFromNow(-1) }),
      user,
      NOW,
    );

    expect(result.requires_payment).toBe(true);
    expect(result.access_state).toBe('trial_expired');
  });

  it('gates on the exact moment the trial ends, not a day later', () => {
    const result = mapSubscriptionEntity(
      subscription({ status: SubscriptionStatus.TRIALING, trialEndsAt: NOW }),
      user,
      NOW,
    );

    expect(result.requires_payment).toBe(true);
  });

  it('gates an unpaid subscription', () => {
    const result = mapSubscriptionEntity(subscription({ status: SubscriptionStatus.UNPAID }), user, NOW);

    expect(result.requires_payment).toBe(true);
    expect(result.access_state).toBe('payment_required');
  });

  it('gates a past-due subscription', () => {
    const result = mapSubscriptionEntity(subscription({ status: SubscriptionStatus.PAST_DUE }), user, NOW);

    expect(result.requires_payment).toBe(true);
    expect(result.access_state).toBe('payment_required');
  });

  it('gates a cancelled subscription, and says so rather than calling it unpaid', () => {
    const result = mapSubscriptionEntity(subscription({ status: SubscriptionStatus.CANCELED }), user, NOW);

    expect(result.requires_payment).toBe(true);
    expect(result.access_state).toBe('cancelled');
  });

  it('gates an account still carrying the withdrawn free plan', () => {
    // Accounts created before the free tier was removed carry `essential` with an active
    // status. Without this they would keep unlimited free access for ever, which is the
    // thing being removed.
    const legacy = { plan: UserPlan.ESSENTIAL } as unknown as UserEntity;

    const result = mapSubscriptionEntity(null, legacy, NOW);

    expect(result.requires_payment).toBe(true);
    expect(result.access_state).toBe('payment_required');
  });

  it('no longer offers the free plan to anybody choosing one', async () => {
    const { SUBSCRIPTION_PLANS } = await import('./subscription-plans');

    expect(SUBSCRIPTION_PLANS.map((plan) => plan.key)).not.toContain(UserPlan.ESSENTIAL);
    expect(SUBSCRIPTION_PLANS.every((plan) => plan.monthlyPrice > 0)).toBe(true);
  });

  describe('a care circle member', () => {
    it('is covered by the account holder and owes nothing', () => {
      // They were invited onto somebody else's plan. Their own row looks like an unpaid
      // account, which is why accepting an invitation used to land them on the payment
      // screen and made joining a care circle impossible.
      const result = mapSubscriptionEntity(null, { plan: UserPlan.ESSENTIAL } as unknown as UserEntity, NOW, true);

      expect(result.requires_payment).toBe(false);
      expect(result.access_state).toBe('covered_by_account_holder');
    });

    it('is covered even when their own trial has expired', () => {
      const result = mapSubscriptionEntity(
        subscription({ status: SubscriptionStatus.TRIALING, trialEndsAt: daysFromNow(-5) }),
        user,
        NOW,
        true,
      );

      expect(result.requires_payment).toBe(false);
    });

    it('is still gated when they belong to no other care circle', () => {
      const result = mapSubscriptionEntity(subscription({ status: SubscriptionStatus.UNPAID }), user, NOW, false);

      expect(result.requires_payment).toBe(true);
    });
  });
});
