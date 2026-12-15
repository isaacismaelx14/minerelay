import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { BetterAuthSessionService } from '../src/auth/auth-session.service';
import { PrismaService } from '../src/db/prisma.service';
import { LockfileController } from '../src/lockfile/lockfile.controller';
import { LockfileService } from '../src/lockfile/lockfile.service';
import { ProfileController } from '../src/profile/profile.controller';
import { ProfileService } from '../src/profile/profile.service';
import { SigningService } from '../src/security/signing.service';
import { UpdatesController } from '../src/updates/updates.controller';
import { UpdatesService } from '../src/updates/updates.service';
import { ConfigService } from '@nestjs/config';

describe('Sync Access (e2e)', () => {
  let app: INestApplication<App>;

  const servers = {
    'public-1': {
      id: 'public-1',
      name: 'Public Server',
      address: 'public.example.com',
      ownerUserId: 'owner-public',
      isPublic: true,
      isArchived: false,
      allowedMinecraftVersions: ['1.21.1'],
      fancyMenuEnabled: false,
      fancyMenuSettings: null,
    },
    'private-1': {
      id: 'private-1',
      name: 'Private Server',
      address: 'private.example.com',
      ownerUserId: 'owner-private',
      isPublic: false,
      isArchived: false,
      allowedMinecraftVersions: ['1.21.1'],
      fancyMenuEnabled: false,
      fancyMenuSettings: null,
    },
    'archived-1': {
      id: 'archived-1',
      name: 'Archived Server',
      address: 'archived.example.com',
      ownerUserId: 'owner-archived',
      isPublic: true,
      isArchived: true,
      allowedMinecraftVersions: ['1.21.1'],
      fancyMenuEnabled: false,
      fancyMenuSettings: null,
    },
  } as const;

  const profileVersions = {
    'public-1': {
      profileId: 'public-profile',
      version: 3,
      minecraftVersion: '1.21.1',
      loader: 'fabric',
      loaderVersion: '0.16.14',
      defaultServerName: 'Public Server',
      defaultServerAddress: 'public.example.com',
      fancyMenuEnabled: false,
      fancyMenuSettings: null,
      lockUrl: 'http://localhost:3000/v1/locks/public-profile/3',
      lockJson: {
        profileId: 'public-profile',
        version: 3,
        minecraftVersion: '1.21.1',
        loader: 'fabric',
        loaderVersion: '0.16.14',
        defaultServer: {
          name: 'Public Server',
          address: 'public.example.com',
        },
        items: [],
        resources: [],
        shaders: [],
        configs: [],
        runtimeHints: {
          javaMajor: 17,
          minMemoryMb: 2048,
          maxMemoryMb: 4096,
        },
        branding: {
          serverName: 'Public Server',
        },
        fancyMenu: {
          enabled: false,
          mode: 'simple',
          playButtonLabel: 'Play',
          hideSingleplayer: true,
          hideMultiplayer: true,
          hideRealms: true,
        },
      },
      summaryAdd: 2,
      summaryRemove: 0,
      summaryUpdate: 1,
      summaryKeep: 8,
      createdAt: new Date(),
      serverId: 'public-1',
    },
    'private-1': {
      profileId: 'private-profile',
      version: 2,
      minecraftVersion: '1.21.1',
      loader: 'fabric',
      loaderVersion: '0.16.14',
      defaultServerName: 'Private Server',
      defaultServerAddress: 'private.example.com',
      fancyMenuEnabled: false,
      fancyMenuSettings: null,
      lockUrl: 'http://localhost:3000/v1/locks/private-profile/2',
      lockJson: {
        profileId: 'private-profile',
        version: 2,
        minecraftVersion: '1.21.1',
        loader: 'fabric',
        loaderVersion: '0.16.14',
        defaultServer: {
          name: 'Private Server',
          address: 'private.example.com',
        },
        items: [],
        resources: [],
        shaders: [],
        configs: [],
        runtimeHints: {
          javaMajor: 17,
          minMemoryMb: 2048,
          maxMemoryMb: 4096,
        },
        branding: {
          serverName: 'Private Server',
        },
        fancyMenu: {
          enabled: false,
          mode: 'simple',
          playButtonLabel: 'Play',
          hideSingleplayer: true,
          hideMultiplayer: true,
          hideRealms: true,
        },
      },
      summaryAdd: 0,
      summaryRemove: 0,
      summaryUpdate: 0,
      summaryKeep: 10,
      createdAt: new Date(),
      serverId: 'private-1',
    },
  } as const;

  const membershipByServer = {
    'private-1': new Set(['member-1']),
  } as const;

  const prismaMock = {
    server: {
      findUnique: jest.fn((args: { where: { id: string } }) => {
        const serverId = args.where.id;
        return servers[serverId as keyof typeof servers] ?? null;
      }),
      findFirst: jest.fn(
        (args: {
          where: {
            id: string;
            OR: Array<{
              organization?: { members: { some: { userId: string } } };
              players?: { some: { userId: string } };
            }>;
          };
        }) => {
          const serverId = args.where.id;
          const userId =
            args.where.OR[0]?.organization?.members?.some?.userId ||
            args.where.OR[1]?.players?.some?.userId;
          const allowed =
            typeof userId === 'string' &&
            serverId in membershipByServer &&
            membershipByServer[serverId as keyof typeof membershipByServer].has(
              userId,
            );
          return allowed ? { id: serverId } : null;
        },
      ),
    },
    profileVersion: {
      findFirst: jest.fn(
        (args: {
          where: { serverId?: string; profileId?: string; version?: number };
        }) => {
          if (args.where.serverId) {
            return (
              profileVersions[
                args.where.serverId as keyof typeof profileVersions
              ] ?? null
            );
          }

          if (args.where.profileId && args.where.version !== undefined) {
            const match = Object.values(profileVersions).find(
              (entry) =>
                entry.profileId === args.where.profileId &&
                entry.version === args.where.version,
            );
            if (!match) {
              return null;
            }
            return {
              id: `${match.serverId}-${match.version}`,
              lockJson: match.lockJson,
              serverId: match.serverId,
            };
          }

          return null;
        },
      ),
    },
  };

  const authSessionMock = {
    getSession: jest.fn((req: { headers: { [key: string]: string } }) => {
      const userId = req.headers['x-test-user-id'];
      if (!userId) {
        return null;
      }

      return {
        user: {
          id: userId,
          email: `${userId}@example.com`,
          name: userId,
        },
        session: {
          id: `session-${userId}`,
          userId,
        },
      };
    }),
  };

  const configMock = {
    get: jest.fn((key: string) => {
      if (key === 'SERVER_ID') {
        return 'public-1';
      }
      if (key === 'PUBLIC_BASE_URL') {
        return 'http://localhost:3000';
      }
      return null;
    }),
  };

  const signingMock = {
    signProfileMetadata: jest.fn(() => null),
    signLockPayload: jest.fn(() => null),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      controllers: [ProfileController, UpdatesController, LockfileController],
      providers: [
        ProfileService,
        UpdatesService,
        LockfileService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: BetterAuthSessionService, useValue: authSessionMock },
        { provide: ConfigService, useValue: configMock },
        { provide: SigningService, useValue: signingMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('allows public profile and blocks private profile without membership', async () => {
    await request(app.getHttpServer())
      .get('/v1/servers/public-1/profile')
      .expect(200);

    await request(app.getHttpServer())
      .get('/v1/servers/private-1/profile')
      .expect(403);
  });

  it('allows private profile and updates for authenticated members', async () => {
    await request(app.getHttpServer())
      .get('/v1/servers/private-1/profile')
      .set('x-test-user-id', 'member-1')
      .expect(200);

    const updatesResponse = await request(app.getHttpServer())
      .get('/v1/servers/private-1/updates')
      .set('x-test-user-id', 'member-1')
      .expect(200);

    expect(updatesResponse.body).toEqual(
      expect.objectContaining({
        to: 2,
      }),
    );
  });

  it('blocks private lockfile access without membership and allows with membership', async () => {
    await request(app.getHttpServer())
      .get('/v1/locks/private-profile/2')
      .expect(403);

    await request(app.getHttpServer())
      .get('/v1/locks/private-profile/2')
      .set('x-test-user-id', 'member-1')
      .expect(200);
  });

  it('returns not found for archived server sync resources', async () => {
    await request(app.getHttpServer())
      .get('/v1/servers/archived-1/profile')
      .expect(404);
  });
});
