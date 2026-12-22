import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { extractBearerToken } from '../../../../shared/http/extractBearerToken';
import { InvalidSessionException } from '../../domain/exceptions/InvalidSessionException';

/** The agent's session token, to forward it to Saba. */
export const SessionToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const token = extractBearerToken(
      context.switchToHttp().getRequest<Request>()
    );
    if (!token) throw new InvalidSessionException();
    return token;
  }
);
