import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { getEnvironment } from '../../config/environment';

/**
 * Owns the Stripe SDK instance.
 *
 * Wrapped rather than constructed inline so that a missing `STRIPE_SECRET_KEY` fails at the
 * call site with a clear message instead of at module load — the API has to keep serving
 * every non-billing route in an environment where Stripe was never configured, which is the
 * normal state of a developer's machine.
 *
 * The SDK replaces a hand-rolled `fetch` client. What it buys, specifically:
 *
 *   - `webhooks.constructEvent` verifies the signature *and* enforces a timestamp tolerance.
 *     The previous implementation checked the HMAC but never compared `t` against the clock,
 *     so a captured webhook body stayed replayable indefinitely.
 *   - Typed event payloads. Refund and dispute objects are nested enough that hand-written
 *     types were going to drift from the API.
 *   - Idempotency keys and automatic retry on network errors, so a timed-out checkout
 *     creation does not quietly bill the customer twice.
 */
@Injectable()
export class StripeClient {
  private readonly logger = new Logger(StripeClient.name);
  private instance: Stripe | null = null;

  /** True when billing can actually be used. Callers use it to degrade rather than throw. */
  isConfigured() {
    return Boolean(getEnvironment().stripeSecretKey);
  }

  get client(): Stripe {
    if (this.instance) {
      return this.instance;
    }

    const env = getEnvironment();
    if (!env.stripeSecretKey) {
      throw new InternalServerErrorException('Stripe is not configured on the server.');
    }

    this.instance = new Stripe(env.stripeSecretKey, {
      // Pinned deliberately. Stripe ships breaking changes behind dated versions, and an
      // unpinned account-default version means an upgrade in the Stripe dashboard silently
      // changes the shape of every webhook this service parses.
      apiVersion: '2025-08-27.basil',
      maxNetworkRetries: 2,
      timeout: 20_000,
      appInfo: { name: 'Welluna', url: 'https://www.getwelluna.com' },
    });

    this.logger.log(`Stripe client ready (${env.stripeSecretKey.startsWith('sk_live') ? 'LIVE' : 'test'} mode).`);
    return this.instance;
  }

  /**
   * Verifies a webhook delivery and returns the typed event.
   *
   * Throws on a bad signature, a missing secret, or a payload older than the tolerance
   * window — all of which must be answered with a 4xx so Stripe stops retrying something
   * that will never succeed.
   */
  constructEvent(rawBody: Buffer, signature: string): Stripe.Event {
    const env = getEnvironment();
    if (!env.stripeWebhookSecret) {
      throw new InternalServerErrorException('Stripe webhook secret is not configured.');
    }

    // 300s is Stripe's own documented default. Left explicit because the whole point of
    // moving to the SDK was to stop this check being absent.
    return this.client.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret, 300);
  }
}
