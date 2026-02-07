import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Extract the region code from the request header.
 * Usage: @Region() regionCode: string
 */
export const Region = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    return request.headers['x-region'] ?? request.query?.region ?? 'GH';
  },
);
