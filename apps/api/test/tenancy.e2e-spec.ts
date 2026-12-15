import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { App } from 'supertest/types';
import { BetterAuthSessionGuard } from '../src/auth/auth-session.guard';
import { PrismaService } from '../src/db/prisma.service';
import { LauncherSecurityUseCases } from '../src/launcher-security/application/launcher-security.use-cases';
import { SystemAdminService } from '../src/tenancy/system-admin.service';
import {
  TenantScopedController,
  TenantServersController,
} from '../src/tenancy/tenancy.controller';
import { TenancyService } from '../src/tenancy/tenancy.service';
import { DiscordAutoInviteService } from '../src/tenancy/discord-auto-invite.service';
import { ServerMemberRole } from '@prisma/client';

jest.mock('../src/auth/auth-session.guard', () => ({
  BetterAuthSessionGuard: class BetterAuthSessionGuard {},
}));

describe('TenancyController (e2e)', () => {
  let app: INestApplication<App>;

  const currentUser = {
    id: 'user-1',
    email: 'user@example.com',
    name: 'User',
    emailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    image: null,
    username: 'user',
    displayUsername: 'user',
  };

  const prismaMock = {
    server: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    serverPlayer: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
    member: {
      findMany: jest.fn(),
    },
    userPreference: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    session: {
      updateMany: jest.fn(),
    },
    appSetting: {
      findUnique: jest.fn(),
    },
    systemSetting: {
      findUnique: jest.fn(),
    },
    auditEvent: {
      create: jest.fn(),
    },
    serverInvitation: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn((callback: (trx: unknown) => unknown) =>
      callback({
        member: {
          upsert: jest.fn(),
          create: jest.fn(),
        },
        serverPlayer: {
          upsert: jest.fn(),
          create: jest.fn(),
        },
        serverInvitation: {
          update: jest.fn(),
        },
        auditEvent: {
          create: jest.fn(),
        },
      }),
    ),
  };

  const systemMock = {
    getSettings: jest.fn(),
    isSystemOwner: jest.fn(),
    ensureSystemReader: jest.fn(),
    getSystemRoles: jest.fn().mockResolvedValue([]),
  };

  const discordMock = {
    tryAutoInvite: jest.fn(),
  };

  const launcherSecurityMock = {
    issuePairingClaim: jest.fn(),
  };

  const authGuardMock = {
    canActivate: jest.fn(() => true),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      controllers: [TenantServersController, TenantScopedController],
      providers: [
        TenancyService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: SystemAdminService, useValue: systemMock },
        { provide: DiscordAutoInviteService, useValue: discordMock },
        { provide: LauncherSecurityUseCases, useValue: launcherSecurityMock },
        { provide: BetterAuthSessionGuard, useValue: authGuardMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      (req as Request & { authUser?: unknown }).authUser = currentUser;
      (req as Request & { authSession?: unknown }).authSession = {
        id: 'session-1',
        userId: currentUser.id,
        activeOrganizationId: null,
      };
      (req as Request & { auth?: unknown }).auth = {
        user: currentUser,
        session: (req as Request & { authSession?: unknown }).authSession,
      };
      next();
    });
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /v1/servers returns user-visible servers with role/player flags', async () => {
    prismaMock.server.findMany.mockResolvedValue([
      {
        id: 'server-1',
        slug: 'alpha',
        name: 'Alpha',
        address: 'alpha.example.com',
        ownerUserId: 'owner-1',
        isArchived: false,
        isPublic: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        organization: {
          id: 'org-1',
          members: [{ role: ServerMemberRole.admin }],
        },
        players: [{ id: 'player-entry' }],
      },
    ]);

    const response = await request(app.getHttpServer())
      .get('/v1/servers')
      .expect(200);

    expect(response.body).toEqual([
      expect.objectContaining({
        id: 'server-1',
        slug: 'alpha',
        role: ServerMemberRole.admin,
        isPlayer: true,
        playerOnly: false,
      }),
    ]);
  });

  it('POST /v1/servers/public/:serverId/join denies join when feature flag is disabled', async () => {
    prismaMock.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      isPublic: true,
      isArchived: false,
    });
    systemMock.getSettings.mockResolvedValue({
      featurePublicServerJoinEnabled: false,
    });

    await request(app.getHttpServer())
      .post('/v1/servers/public/server-1/join')
      .expect(403);
  });

  it('PATCH /v1/s/:serverSlug/archive archives for owner users', async () => {
    prismaMock.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      address: 'alpha.example.com',
      ownerUserId: currentUser.id,
      isArchived: false,
      isPublic: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      organization: {
        members: [],
      },
      players: [{ id: 'player-entry' }],
    });
    prismaMock.server.update.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      isArchived: true,
      archivedAt: new Date(),
    });

    const response = await request(app.getHttpServer())
      .patch('/v1/s/alpha/archive')
      .send({ isArchived: true })
      .expect(200);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: 'server-1',
        isArchived: true,
      }),
    );
  });

  it('POST /v1/s/:serverSlug/discord/auto-invite/:userId/retry triggers Discord retry for owner', async () => {
    prismaMock.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      address: 'alpha.example.com',
      ownerUserId: currentUser.id,
      isArchived: false,
      isPublic: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      organization: {
        members: [],
      },
      players: [{ id: 'player-entry' }],
    });
    discordMock.tryAutoInvite.mockResolvedValue({
      status: 'success',
    });

    const response = await request(app.getHttpServer())
      .post('/v1/s/alpha/discord/auto-invite/player-2/retry')
      .expect(201);

    expect(response.body).toEqual(
      expect.objectContaining({
        status: 'success',
      }),
    );
    expect(discordMock.tryAutoInvite).toHaveBeenCalledWith({
      serverId: 'server-1',
      targetUserId: 'player-2',
      actorUserId: currentUser.id,
      trigger: 'manual_retry',
    });
  });
});
