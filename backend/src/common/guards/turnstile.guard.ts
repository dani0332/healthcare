import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { TurnstileService } from '../../modules/turnstile/turnstile.service';
import { resolveClientIp } from '../request-ip';

export const TURNSTILE_ACTION_METADATA = 'turnstile_action';

/**
 * Requires a solved Turnstile challenge on a public endpoint.
 *
 * **A guard rather than a check inside the handler, and the ordering matters.** Sign-in runs
 * behind `LocalAuthGuard`, which verifies the password before the handler body is reached —
 * so a check written in the handler would run *after* every brute-force attempt had already
 * been tested against the real credential. Guards run in the order they are listed, so this
 * belongs after `CustomerAccessGuard` and before `LocalAuthGuard`.
 *
 * The token is read from the request body, where the form puts it, and discarded with the
 * rest of the body afterwards — it is single-use at Cloudflare and worth nothing twice.
 */
export const RequireTurnstile = (action: string) => SetMetadata(TURNSTILE_ACTION_METADATA, action);

@Injectable()
export class TurnstileGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly turnstile: TurnstileService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const action = this.reflector.getAllAndOverride<string | undefined>(TURNSTILE_ACTION_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Opt-in, like `CustomerAccessGuard`: an undecorated route is simply not one of the
    // endpoints this protects, rather than one that fails closed.
    if (!action) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const body = (request.body ?? {}) as { turnstileToken?: unknown };
    const token = typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined;

    await this.turnstile.verify(token, resolveClientIp(request), action);
    return true;
  }
}
