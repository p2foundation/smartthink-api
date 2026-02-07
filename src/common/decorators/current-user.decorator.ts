import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { JwtPayload } from '../../shared';

/**
 * Extract the current authenticated user from the request.
 * Usage: @CurrentUser() user: JwtPayload
 */
export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtPayload;
    if (data) {
      return user[data];
    }
    return user;
  },
);
