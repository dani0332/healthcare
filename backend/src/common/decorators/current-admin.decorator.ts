import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AdminSessionUser } from '../../modules/admin-auth/admin-auth.types';

/**
 * The authenticated admin, as resolved by `AdminJwtStrategy`. Distinct from `@CurrentUser()`,
 * which yields an end-user session — the two never appear on the same request.
 */
export const CurrentAdmin = createParamDecorator((_: unknown, context: ExecutionContext): AdminSessionUser | undefined => {
  const request = context.switchToHttp().getRequest();
  return request.user as AdminSessionUser | undefined;
});
