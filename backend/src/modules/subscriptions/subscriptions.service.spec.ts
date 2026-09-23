import { InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { UserEntity } from '../users/entities/user.entity';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionPlanEntity } from './entities/subscription-plan.entity';
import { SubscriptionsService } from './subscriptions.service';

function repositoryMock() {
  return {
    create: jest.fn((value) => value),
    findOne: jest.fn(),
    save: jest.fn(),
  };
}

function signatureFor(payload: Buffer, secret: string) {
  const timestamp = '1800000000';
  const digest = createHmac('sha256', secret).update(`${timestamp}.${payload.toString('utf8')}`).digest('hex');
  return `t=${timestamp},v1=${digest}`;
}

describe('SubscriptionsService webhooks', () => {
  let service: SubscriptionsService;
  const originalEnv = process.env;

  beforeEach(async () => {
    jest.resetModules();
    process.env = {
      ...originalEnv,
      FRONTEND_URL: 'http://localhost:3000',
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        { provide: getRepositoryToken(SubscriptionEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(SubscriptionPlanEntity), useValue: { ...repositoryMock(), find: jest.fn().mockResolvedValue([]) } },
        { provide: getRepositoryToken(UserEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(AuditLogEntity), useValue: repositoryMock() },
      ],
    }).compile();

    service = moduleRef.get(SubscriptionsService);
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('rejects webhook requests without a raw body or signature', async () => {
    await expect(service.handleWebhook(undefined, undefined)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects webhook requests with an invalid signature', async () => {
    const payload = Buffer.from(JSON.stringify({ type: 'ping', data: { object: {} } }));

    await expect(service.handleWebhook(payload, 't=1800000000,v1=bad')).rejects.toThrow(UnauthorizedException);
  });

  it('accepts a valid signed webhook event', async () => {
    const payload = Buffer.from(JSON.stringify({ type: 'ping', data: { object: {} } }));

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test'))).resolves.toEqual({ received: true });
  });

  it('fails closed when the webhook secret is not configured', async () => {
    process.env.STRIPE_WEBHOOK_SECRET = '';
    const payload = Buffer.from(JSON.stringify({ type: 'ping', data: { object: {} } }));

    await expect(service.handleWebhook(payload, signatureFor(payload, 'whsec_test'))).rejects.toThrow(InternalServerErrorException);
  });
});
