import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthSessionUser } from '../../modules/auth/auth.types';

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): AuthSessionUser | undefined => {
  const request = context.switchToHttp().getRequest();
  return request.user as AuthSessionUser | undefined;
});
