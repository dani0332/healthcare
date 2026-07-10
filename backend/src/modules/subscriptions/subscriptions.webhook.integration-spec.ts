import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import express from 'express';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

function stripeSignature(payload: string, secret: string) {
  const timestamp = '1800000000';
  const digest = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  return `t=${timestamp},v1=${digest}`;
}

describe('Subscriptions webhook integration', () => {
  let app: INestApplication;
  const subscriptionsService = {
    handleWebhook: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      controllers: [SubscriptionsController],
      providers: [{ provide: SubscriptionsService, useValue: subscriptionsService }],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(
      express.json({
        verify: (request, _response, buffer) => {
          (request as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
        },
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('accepts a signed Stripe webhook without requiring an auth session', async () => {
    const payload = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_test' } } });
    subscriptionsService.handleWebhook.mockResolvedValue({ received: true });

    await request(app.getHttpServer())
      .post('/subscriptions/webhook')
      .set('stripe-signature', stripeSignature(payload, 'whsec_test'))
      .set('content-type', 'application/json')
      .send(payload)
      .expect(201)
      .expect({ received: true });

    expect(subscriptionsService.handleWebhook).toHaveBeenCalledWith(expect.any(Buffer), expect.stringContaining('v1='));
  });
});
