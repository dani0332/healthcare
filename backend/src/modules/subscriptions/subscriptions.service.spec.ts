import { UserPreferencesEntity } from '../users/entities/user-preferences.entity';
import { EmailService } from '../notifications/email.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { StripeEventEntity } from './entities/stripe-event.entity';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { StripeClient } from './stripe.client';
import { SubscriptionsService } from './subscriptions.service';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';

function repositoryMock() {
  return {
    create: jest.fn((value) => value),
    findOne: jest.fn(),
    save: jest.fn(async (value) => value),
    insert: jest.fn(),
    update: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
  };
}

/**
 * Builds a genuine Stripe signature header. The timestamp is `now` rather than a constant
 * because the SDK enforces a tolerance window — which is the whole reason for moving off the
 * hand-rolled verifier, and a frozen timestamp would stop exercising it.
 */
function signatureFor(payload: Buffer, secret: string, atSeconds = Math.floor(Date.now() / 1000)) {
  const digest = createHmac('sha256', secret).update(`${atSeconds}.${payload.toString('utf8')}`).digest('hex');
  return `t=${atSeconds},v1=${digest}`;
}

function eventPayload(type: string, object: unknown, id = `evt_${Math.random().toString(36).slice(2)}`) {
  return Buffer.from(JSON.stringify({ id, type, data: { object } }));
}

describe('SubscriptionsService webhooks', () => {
  let service: SubscriptionsService;
  let subscriptions: ReturnType<typeof repositoryMock>;
  let users: ReturnType<typeof repositoryMock>;
  let events: ReturnType<typeof repositoryMock>;
  const originalEnv = process.env;

  beforeEach(async () => {
    jest.resetModules();
    process.env = {
      ...originalEnv,
      FRONTEND_URL: 'http://localhost:3000',
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
      // Needed because webhook verification goes through the SDK instance. Never used to
      // sign anything here.
      STRIPE_SECRET_KEY: 'sk_test_placeholder',
      STRIPE_SOLO_MONTHLY_PRICE_ID: 'price_solo_monthly',
    };

    subscriptions = repositoryMock();
    users = repositoryMock();
    events = repositoryMock();

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        // The real client: signature verification and the tolerance window are the behaviour
        // under test, so mocking them would test nothing.
        StripeClient,
        { provide: getRepositoryToken(SubscriptionEntity), useValue: subscriptions },
        { provide: getRepositoryToken(SubscriptionPlanEntity), useValue: repositoryMock() },
        // Used only to tell whether an account is covered by somebody else's plan; the
        // flows under test never reach it.
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { createQueryBuilder: jest.fn(), count: jest.fn().mockResolvedValue(0), find: jest.fn().mockResolvedValue([]), update: jest.fn().mockResolvedValue({ affected: 0 }) } },
        // Owning a care profile is what rules an account out of being covered by somebody
        // else's plan; these tests have no profiles.
        { provide: getRepositoryToken(CareProfileEntity), useValue: { count: jest.fn().mockResolvedValue(0), find: jest.fn().mockResolvedValue([]), update: jest.fn().mockResolvedValue({ affected: 0 }) } },
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: getRepositoryToken(AuditLogEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(StripeEventEntity), useValue: events },
        // Checkout is behind the subscription_checkout kill switch; open by default here.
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

    service = moduleRef.get(SubscriptionsService);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  it('rejects webhook requests without a raw body or signature', async () => {
    await expect(service.handleWebhook(undefined, undefined)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects webhook requests with an invalid signature', async () => {
    const payload = eventPayload('ping', {});

    await expect(service.handleWebhook(payload, `t=${Math.floor(Date.now() / 1000)},v1=bad`)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a correctly signed payload that is older than the tolerance window', async () => {
    // The defect this replaced: the previous verifier checked the HMAC but never compared
    // the timestamp to the clock, so a captured body stayed replayable forever.
    const payload = eventPayload('ping', {});
    const anHourAgo = Math.floor(Date.now() / 1000) - 3600;

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test', anHourAgo))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('accepts a valid signed webhook event', async () => {
    const payload = eventPayload('ping', {});

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test'))).resolves.toEqual({ received: true });
  });

  it('fails closed when the webhook secret is not configured', async () => {
    process.env.STRIPE_WEBHOOK_SECRET = '';
    const payload = eventPayload('ping', {});

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test'))).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it('skips an event it has already processed', async () => {
    const payload = eventPayload('customer.subscription.updated', { id: 'sub_1' }, 'evt_dup');
    events.findOne.mockResolvedValue({ eventId: 'evt_dup', processedAt: new Date() });

    const result = await service.handleWebhook(payload, signatureFor(payload, 'whsec_test'));

    expect(result).toEqual({ received: true, duplicate: true });
    // The decisive assertion: the handler never ran, so no subscription was touched.
    expect(subscriptions.save).not.toHaveBeenCalled();
  });

  it('lets a retry through when the previous attempt failed part-way', async () => {
    const payload = eventPayload('ping', {}, 'evt_retry');
    events.findOne.mockResolvedValue({ eventId: 'evt_retry', processedAt: null, errorMessage: 'boom' });

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test'))).resolves.toEqual({ received: true });
  });

  it('acknowledges an event type it does not handle rather than failing', async () => {
    // A non-2xx tells Stripe to retry for three days. Unhandled types must not do that.
    const payload = eventPayload('radar.early_fraud_warning.created', { id: 'issfr_1' });
    events.findOne.mockResolvedValue(null);

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test'))).resolves.toEqual({ received: true });
  });
});

describe('SubscriptionsService entitlement mapping', () => {
  let service: SubscriptionsService;
  let subscriptions: ReturnType<typeof repositoryMock>;
  let users: ReturnType<typeof repositoryMock>;
  const originalEnv = process.env;

  beforeEach(async () => {
    process.env = {
      ...originalEnv,
      FRONTEND_URL: 'http://localhost:3000',
      STRIPE_SECRET_KEY: 'sk_test_placeholder',
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
      STRIPE_SOLO_MONTHLY_PRICE_ID: 'price_solo_monthly',
    };

    subscriptions = repositoryMock();
    users = repositoryMock();

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        StripeClient,
        { provide: getRepositoryToken(SubscriptionEntity), useValue: subscriptions },
        { provide: getRepositoryToken(SubscriptionPlanEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { createQueryBuilder: jest.fn(), count: jest.fn().mockResolvedValue(0), find: jest.fn().mockResolvedValue([]), update: jest.fn().mockResolvedValue({ affected: 0 }) } },
        // Owning a care profile is what rules an account out of being covered by somebody
        // else's plan; these tests have no profiles.
        { provide: getRepositoryToken(CareProfileEntity), useValue: { count: jest.fn().mockResolvedValue(0), find: jest.fn().mockResolvedValue([]), update: jest.fn().mockResolvedValue({ affected: 0 }) } },
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: getRepositoryToken(AuditLogEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(StripeEventEntity), useValue: repositoryMock() },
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

    service = moduleRef.get(SubscriptionsService);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  /** Drives the private writer through the one public path that reaches it. */
  async function applyStatus(stripeStatus: string) {
    const user = { id: 'user-1', plan: UserPlan.ESSENTIAL, stripeCustomerId: 'cus_1', stripeSubscriptionId: null };
    users.findOne.mockResolvedValue(user);
    subscriptions.findOne.mockResolvedValue(null);

    await (service as unknown as { applyStripeSubscription(s: unknown): Promise<void> }).applyStripeSubscription({
      id: 'sub_1',
      customer: 'cus_1',
      status: stripeStatus,
      cancel_at_period_end: false,
      trial_end: null,
      metadata: { userId: 'user-1' },
      items: { data: [{ price: { id: 'price_solo_monthly' }, current_period_start: 1, current_period_end: 2 }] },
    });

    return { user, saved: subscriptions.save.mock.calls[0]?.[0] };
  }

  it.each([
    ['active', SubscriptionStatus.ACTIVE, UserPlan.SOLO],
    ['trialing', SubscriptionStatus.TRIALING, UserPlan.SOLO],
  ])('grants the paid plan while %s', async (stripeStatus, expectedStatus, expectedPlan) => {
    const { user, saved } = await applyStatus(stripeStatus);

    expect(saved.status).toBe(expectedStatus);
    expect(user.plan).toBe(expectedPlan);
  });

  it.each([
    ['canceled', SubscriptionStatus.CANCELED],
    ['unpaid', SubscriptionStatus.UNPAID],
    ['past_due', SubscriptionStatus.PAST_DUE],
    // The bug this replaced: unrecognised statuses fell through to ACTIVE, so a subscription
    // whose very first payment never cleared was granted the paid plan.
    ['incomplete', SubscriptionStatus.UNPAID],
    ['incomplete_expired', SubscriptionStatus.UNPAID],
  ])('drops the user back to Essential while %s', async (stripeStatus, expectedStatus) => {
    const { user, saved } = await applyStatus(stripeStatus);

    expect(saved.status).toBe(expectedStatus);
    expect(user.plan).toBe(UserPlan.ESSENTIAL);
  });

  it('treats an unknown status as unpaid rather than active', async () => {
    const { user, saved } = await applyStatus('some_future_status');

    expect(saved.status).toBe(SubscriptionStatus.UNPAID);
    expect(user.plan).toBe(UserPlan.ESSENTIAL);
  });
});
