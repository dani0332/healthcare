import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { getEnvironment } from '../../config/environment';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const VERIFY_TIMEOUT_MS = 8_000;

type SiteverifyResponse = {
  success?: boolean;
  'error-codes'?: string[];
};

/**
 * Cloudflare Turnstile verification, in one place.
 *
 * There were two copies of this before — one for the waitlist, one for public well-wishes —
 * and they had already drifted: different timeouts, different behaviour when the secret is
 * missing, different messages. Adding a third for sign-in would have made three.
 *
 * ## When it enforces
 *
 * If `TURNSTILE_SECRET_KEY` is set, every call is verified. If it is not set, production
 * refuses the request and every other environment logs loudly and allows it, so a developer
 * without Cloudflare keys can still sign in locally while a misconfigured production cannot
 * quietly serve an unprotected login form.
 *
 * ## Replay
 *
 * Tokens are single-use at Cloudflare: verifying the same one twice comes back as
 * `timeout-or-duplicate`. That is reported separately from a malformed token because the
 * two need different things from the person — one means "try the challenge again", the
 * other usually means the widget never completed.
 */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private readonly env = getEnvironment();

  /** Whether a secret is configured at all. */
  get isConfigured() {
    return this.env.turnstileSecretKey.trim().length > 0;
  }

  /**
   * Throws unless the token is valid for this request.
   *
   * `action` is only used in log lines, to say which form failed.
   */
  async verify(token: string | undefined, remoteIp: string | null, action: string): Promise<void> {
    const secret = this.env.turnstileSecretKey.trim();

    if (!secret) {
      if (this.env.nodeEnv === 'production') {
        throw new ServiceUnavailableException('Security verification is not configured.');
      }
      this.logger.warn(
        `TURNSTILE_SECRET_KEY is not set — the security check on "${action}" is being skipped. ` +
          'This is allowed outside production only.',
      );
      return;
    }

    const response = token?.trim();
    if (!response) {
      throw new BadRequestException('Please complete the security check.');
    }

    const payload = new URLSearchParams({ secret, response });
    if (remoteIp) {
      // Checked by Cloudflare against the address that solved the challenge, which is why
      // the caller has to pass the real client IP rather than a proxy's.
      payload.set('remoteip', remoteIp);
    }

    let result: SiteverifyResponse;
    try {
      const siteverify = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: payload,
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      });

      if (!siteverify.ok) {
        throw new Error(`Turnstile returned ${siteverify.status}.`);
      }

      result = (await siteverify.json()) as SiteverifyResponse;
    } catch (error) {
      // Cloudflare being unreachable is not the caller's fault, and must not read as a
      // failed challenge — otherwise an outage looks to every user like they got it wrong.
      this.logger.error(
        `Turnstile verification could not be completed for "${action}": ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      throw new ServiceUnavailableException('Security verification is temporarily unavailable. Please try again.');
    }

    if (result.success) return;

    const codes = result['error-codes'] ?? [];
    this.logger.warn(`Turnstile rejected "${action}": ${codes.join(', ') || 'no error code'}`);

    if (codes.includes('timeout-or-duplicate')) {
      throw new BadRequestException('That security check has expired or was already used. Please try again.');
    }

    throw new BadRequestException('Security verification failed. Please complete the check and try again.');
  }
}
