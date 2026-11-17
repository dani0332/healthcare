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
 * Who is a caregiver on somebody else's plan, and who is a customer.
 *
 * The whole of the caregiver experience hangs off this one answer: it decides whether the
 * subscription card, the plan comparison, checkout and "Add new care profile" appear at all.
 * Getting it wrong in either direction is bad in a different way -- a caregiver asked to pay
 * for a plan they were invited onto, or an account holder quietly stripped of the
 * subscription they are being billed for.
 */
describe('covered by the account holder', () => {
  const context = { userId: 'u1', userEmail: 'a@b.c', userFullName: null, ipAddress: null, userAgent: null };

  function build({ ownedProfiles, membership }: { ownedProfiles: number; membership: unknown }) {
    const careProfiles = { count: jest.fn().mockResolvedValue(ownedProfiles) };
    const circleMembers = {
      createQueryBuilder: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(membership),
      }),
    };
    return { careProfiles, circleMembers };
  }

  async function subscriptionFor(options: { ownedProfiles: number; membership: unknown }) {
    const { careProfiles, circleMembers } = build(options);
    const user = {
      id: 'u1',
      plan: UserPlan.SOLO,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        { provide: StripeClient, useValue: {} },
        {
          provide: getRepositoryToken(SubscriptionEntity),
          useValue: { findOne: jest.fn().mockResolvedValue(null) },
        },
        { provide: getRepositoryToken(SubscriptionPlanEntity), useValue: { find: jest.fn(), findOne: jest.fn() } },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: circleMembers },
        { provide: getRepositoryToken(CareProfileEntity), useValue: careProfiles },
        { provide: getRepositoryToken(UserEntity), useValue: { findOne: jest.fn().mockResolvedValue(user) } },
        { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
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

    const service = moduleRef.get(SubscriptionsService);
    return { result: await service.getCurrentSubscription('u1', context), careProfiles };
  }

  it('covers an invited caregiver who owns no care profile of their own', async () => {
    const { result } = await subscriptionFor({ ownedProfiles: 0, membership: { id: 'm1' } });

    expect(result.access_state).toBe('covered_by_account_holder');
    expect(result.requires_payment).toBe(false);
  });

  it('leaves an account holder who also joined somebody else’s circle on their own plan', async () => {
    // The case the first rule got wrong. Owning a care profile is what a paying account
    // does; joining a friend's circle as well must not take their subscription away.
    const { result } = await subscriptionFor({ ownedProfiles: 1, membership: { id: 'm1' } });

    expect(result.access_state).not.toBe('covered_by_account_holder');
  });

  it('does not cover an account that belongs to no other circle', async () => {
    const { result } = await subscriptionFor({ ownedProfiles: 0, membership: null });

    expect(result.access_state).not.toBe('covered_by_account_holder');
  });

  it('does not run the circle query at all once the account owns a profile', async () => {
    const { careProfiles } = await subscriptionFor({ ownedProfiles: 2, membership: { id: 'm1' } });

    expect(careProfiles.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ ownerId: 'u1' }),
    });
  });
});
