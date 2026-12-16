import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTH_PUBLIC_KEY } from './auth-public.decorator';
import type { AuthenticatedRequest } from './auth-request.types';
import { BetterAuthSessionService } from './auth-session.service';

@Injectable()
export class BetterAuthSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: BetterAuthSessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      AUTH_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.sessions.getSession(request);

    if (!session) {
      throw new UnauthorizedException('Authentication required.');
    }

    request.auth = session;
    request.authUser = session.user;
    request.authSession = session.session;

    return true;
  }
}
