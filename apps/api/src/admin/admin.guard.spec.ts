import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminSessionGuard } from './admin.guard';
import { AdminErrorCode } from './common/admin-error-catalog';

describe('AdminSessionGuard', () => {
  function createGuard() {
    const reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;

    const authSessions = {
      getSession: jest.fn(),
    };

    const prisma = {
      userSystemRole: {
        findFirst: jest.fn(),
      },
      server: {
        findFirst: jest.fn(),
      },
      member: {
        findFirst: jest.fn(),
      },
    };

    const errors = {
      fromCode: jest.fn(() => new UnauthorizedException('Auth required')),
    };

    const guard = new AdminSessionGuard(
      reflector,
      authSessions as never,
      prisma as never,
      errors as never,
    );

    return {
      guard,
      reflector,
      authSessions,
      prisma,
      errors,
    };
  }

  function createContext(request: Record<string, unknown>): ExecutionContext {
    return {
      getClass: () => ({}),
      getHandler: () => ({}),
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  }

  it('allows public routes', async () => {
    const { guard, reflector } = createGuard();
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);

    await expect(guard.canActivate(createContext({}))).resolves.toBe(true);
  });

  it('rejects when no Better Auth session is present', async () => {
    const { guard, reflector, authSessions, errors } = createGuard();
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    authSessions.getSession.mockResolvedValue(null);

    await expect(guard.canActivate(createContext({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(errors.fromCode).toHaveBeenCalledWith(AdminErrorCode.AUTH_REQUIRED);
  });

  it('allows authenticated users with server member access', async () => {
    const { guard, reflector, authSessions, prisma } = createGuard();
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    authSessions.getSession.mockResolvedValue({
      user: { id: 'user-1' },
      session: { id: 'session-1', userId: 'user-1' },
    });
    prisma.userSystemRole.findFirst.mockResolvedValue(null);
    prisma.server.findFirst.mockResolvedValue({ id: 'server-1' });
    prisma.member.findFirst.mockResolvedValue(null);

    await expect(guard.canActivate(createContext({}))).resolves.toBe(true);
  });

  it('rejects authenticated users without admin-console access', async () => {
    const { guard, reflector, authSessions, prisma, errors } = createGuard();
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);
    authSessions.getSession.mockResolvedValue({
      user: { id: 'user-2' },
      session: { id: 'session-2', userId: 'user-2' },
    });
    prisma.userSystemRole.findFirst.mockResolvedValue(null);
    prisma.server.findFirst.mockResolvedValue(null);
    prisma.member.findFirst.mockResolvedValue(null);

    await expect(guard.canActivate(createContext({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(errors.fromCode).toHaveBeenCalledWith(AdminErrorCode.AUTH_REQUIRED, {
      message:
        'Admin console access requires server member access (owner/admin/content/status/guest).',
    });
  });
});
