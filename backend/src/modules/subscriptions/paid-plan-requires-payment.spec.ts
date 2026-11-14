import { UserPreferencesEntity } from '../users/entities/user-preferences.entity';
import { EmailService } from '../notifications/email.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { StripeEventEntity } from './entities/stripe-event.entity';
import { StripeClient } from './stripe.client';
import { UserEntity } from '../users/entities/user.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { UserPlan } from '../users/entities/user.enums';

/**
 * A paid plan can only be granted by Stripe.
 *
 * `PATCH /subscriptions/me` used to refuse a paid plan only when three things were all true
 * at once: the plan was not the free one, *and* Stripe was configured, *and* the account
 * already had a Stripe subscription. An account that had never paid satisfies none of the
 * third, so sending `{"plan":"family"}` from the browser moved it onto Family with a fresh
 * fourteen-day trial -- and again the next time, and the time after that.
 *
 * The only plan change that costs nothing is a downgrade to the withdrawn free tier, which
 * is why that one is still allowed through here.
 */
describe('a paid plan cannot be granted from the browser', () => {
  const context = { userId: 'u1', userEmail: 'a@b.c', userFullName: null, ipAddress: null, userAgent: null };

  async function build({ stripeSubscriptionId }: { stripeSubscriptionId: string | null }) {
    const user = { id: 'u1', plan: UserPlan.SOLO, stripeCustomerId: null, stripeSubscriptionId };
    const subscription = {
      id: 'sub-1',
      userId: 'u1',
      plan: UserPlan.SOLO,
      status: 'trialing',
      stripeSubscriptionId,
      stripeCustomerId: null,
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    };
    const subscriptions = {
      findOne: jest.fn().mockResolvedValue(subscription),
      create: jest.fn((v: unknown) => v),
      save: jest.fn((v: unknown) => v),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        { provide: StripeClient, useValue: { isConfigured: () => true } },
        { provide: getRepositoryToken(SubscriptionEntity), useValue: subscriptions },
        { provide: getRepositoryToken(SubscriptionPlanEntity), useValue: { find: jest.fn(), findOne: jest.fn() } },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { createQueryBuilder: jest.fn(), count: jest.fn().mockResolvedValue(0), find: jest.fn().mockResolvedValue([]), update: jest.fn().mockResolvedValue({ affected: 0 }) } },
        { provide: getRepositoryToken(CareProfileEntity), useValue: { count: jest.fn().mockResolvedValue(1), find: jest.fn().mockResolvedValue([]), update: jest.fn().mockResolvedValue({ affected: 0 }) } },
        { provide: getRepositoryToken(UserEntity), useValue: { findOne: jest.fn().mockResolvedValue(user), save: jest.fn() } },
        { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v: unknown) => v), save: jest.fn() } },
        { provide: getRepositoryToken(StripeEventEntity), useValue: { findOne: jest.fn(), save: jest.fn() } },
        {
          provide: getRepositoryToken(UserPreferencesEntity),
          // Only read to move the account off a care profile that has just been archived.
          useValue: { createQueryBuilder: jest.fn() },
        },
        {
          provide: EmailService,
          // Only used to tell a paused Care Circle member their access has gone.
          useValue: { sendCircleMemberPaused: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: EntitlementsService,
          // Enforcement itself is covered in `entitlements.service.spec.ts`; these suites
          // are about what the subscription path does once it is allowed to proceed.
          useValue: {
            assertCanSwitchToPlan: jest.fn().mockResolvedValue(undefined),
            getLimitsForPlan: jest.fn().mockResolvedValue({ maxProfiles: null }),
          },
        },
        { provide: FeatureFlagsService, useValue: { isEnabled: jest.fn().mockResolvedValue(true) } },
      ],
    }).compile();

    return { service: moduleRef.get(SubscriptionsService), subscriptions };
  }

  it('refuses an account that has never paid', async () => {
    // The hole: no Stripe subscription meant nothing stood in the way.
    const { service, subscriptions } = await build({ stripeSubscriptionId: null });

    await expect(service.updateSubscription('u1', { plan: UserPlan.FAMILY } as never, context)).rejects.toThrow(
      /checkout/i,
    );
    expect(subscriptions.save).not.toHaveBeenCalled();
  });

  it('refuses an account that already pays, and points at the portal', async () => {
    const { service, subscriptions } = await build({ stripeSubscriptionId: 'sub_live_1' });

    await expect(service.updateSubscription('u1', { plan: UserPlan.FAMILY } as never, context)).rejects.toThrow(
      /billing portal/i,
    );
    expect(subscriptions.save).not.toHaveBeenCalled();
  });

  it('refuses every paid tier, not just the most expensive one', async () => {
    const { service } = await build({ stripeSubscriptionId: null });

    await expect(service.updateSubscription('u1', { plan: UserPlan.DUO } as never, context)).rejects.toThrow();
    await expect(service.updateSubscription('u1', { plan: UserPlan.FAMILY } as never, context)).rejects.toThrow();
  });

  it('still allows the one change that costs nothing', async () => {
    // Downgrading to the withdrawn free tier takes no money, so it needs no Stripe.
    const { service } = await build({ stripeSubscriptionId: null });

    await expect(service.updateSubscription('u1', { plan: UserPlan.ESSENTIAL } as never, context)).resolves.toBeDefined();
  });
});
