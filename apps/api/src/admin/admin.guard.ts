import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ServerMemberRole, SystemRole } from '@prisma/client';
import { AdminErrorCode } from './common/admin-error-catalog';
import { AdminExceptionMapper } from './common/admin-exception.mapper';
import { ADMIN_PUBLIC_KEY } from './admin-auth.decorator';
import { BetterAuthSessionService } from '../auth/auth-session.service';
import type { AuthenticatedRequest } from '../auth/auth-request.types';
import { PrismaService } from '../db/prisma.service';

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authSessions: BetterAuthSessionService,
    private readonly prisma: PrismaService,
    private readonly errors: AdminExceptionMapper,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      ADMIN_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await Promise.resolve(
      this.authSessions.getSession(request),
    ).catch(() => null);
    if (!session) {
      throw this.errors.fromCode(AdminErrorCode.AUTH_REQUIRED);
    }

    const userId = session.user.id;
    const [systemRole, ownedServer, memberServer] = await Promise.all([
      this.prisma.userSystemRole.findFirst({
        where: {
          userId,
          role: {
            in: [SystemRole.system_owner, SystemRole.support_readonly],
          },
        },
        select: { id: true },
      }),
      this.prisma.server.findFirst({
        where: {
          ownerUserId: userId,
          isArchived: false,
        },
        select: { id: true },
      }),
      this.prisma.member.findFirst({
        where: {
          userId,
          role: {
            in: [
              ServerMemberRole.owner,
              ServerMemberRole.admin,
              ServerMemberRole.content_manager,
              ServerMemberRole.server_status_controller,
              ServerMemberRole.guest,
            ],
          },
          organization: {
            server: {
              isArchived: false,
            },
          },
        },
        select: { id: true },
      }),
    ]);

    if (!systemRole && !ownedServer && !memberServer) {
      throw this.errors.fromCode(AdminErrorCode.AUTH_REQUIRED, {
        message:
          'Admin console access requires server member access (owner/admin/content/status/guest).',
      });
    }

    request.auth = session;
    request.authUser = session.user;
    request.authSession = session.session;
    return true;
  }
}
