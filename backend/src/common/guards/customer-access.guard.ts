import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, applyDecorators } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FeatureFlagsService } from '../../modules/platform-config/feature-flags.service';

export const CUSTOMER_ACCESS_FLAG_METADATA = 'customer_access_flag';
export const CUSTOMER_ACCESS_MESSAGE_METADATA = 'customer_access_message';

/**
 * Closes a public endpoint when its feature flag is off.
 *
 * Marks the endpoint as belonging to the customer-facing product, which the platform can be
 * running with closed (pre-launch, waitlist-only) or open. Hiding the button in the web app
 * is presentation; this is the control, and it is what makes the flag safe to describe as
 * "registration disabled" rather than "registration hidden".
 *
 * Apply it *before* any credential-checking guard in the `@UseGuards` list — guards run in
 * order, so putting it first means a closed sign-in never reaches password verification.
 */
export const RequireCustomerAccess = (flagKey: string, message: string) =>
  applyDecorators(
    SetMetadata(CUSTOMER_ACCESS_FLAG_METADATA, flagKey),
    SetMetadata(CUSTOMER_ACCESS_MESSAGE_METADATA, message),
  );

@Injectable()
export class CustomerAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const flagKey = this.reflector.getAllAndOverride<string | undefined>(CUSTOMER_ACCESS_FLAG_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Unlike `AdminPermissionsGuard`, this one allows by default. It is opt-in decoration on
    // a handful of public routes, not a blanket policy — an undecorated public endpoint is
    // simply not one of the things this switch governs.
    if (!flagKey) {
      return true;
    }

    if (await this.featureFlags.isEnabled(flagKey)) {
      return true;
    }

    const message =
      this.reflector.getAllAndOverride<string | undefined>(CUSTOMER_ACCESS_MESSAGE_METADATA, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'This is not available right now.';

    throw new ForbiddenException(message);
  }
}
