import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { App } from 'supertest/types';
import { LauncherAuthGuard } from '../src/launcher/launcher-auth.guard';
import { LauncherController } from '../src/launcher/launcher.controller';
import { LauncherService } from '../src/launcher/launcher.service';

jest.mock('../src/launcher/launcher-auth.guard', () => ({
  LauncherAuthGuard: class LauncherAuthGuard {},
}));

describe('Launcher account routes (e2e)', () => {
  let app: INestApplication<App>;

  const launcherSession = {
    sessionId: 'launcher-session-1',
    installationId: 'installation-1',
    userId: 'user-1',
    serverId: 'server-1',
    tokenId: 'token-1',
  };

  const launcherServiceMock = {
    createChallenge: jest.fn(),
    createSession: jest.fn(),
    enrollInstallation: jest.fn(),
    getLauncherAccountSession: jest.fn(),
    listLauncherAccountServers: jest.fn(),
    selectLauncherAccountServer: jest.fn(),
    logoutLauncherAccount: jest.fn(),
    getActiveProfile: jest.fn(),
    getActiveLock: jest.fn(),
    getPlayerServerStatus: jest.fn(),
    performPlayerServerAction: jest.fn(),
    openPlayerServerStatusStream: jest.fn(),
  };

  const authGuardMock = {
    canActivate: jest.fn(() => true),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      controllers: [LauncherController],
      providers: [
        { provide: LauncherService, useValue: launcherServiceMock },
        { provide: LauncherAuthGuard, useValue: authGuardMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      (req as Request & { launcherSession?: unknown }).launcherSession =
        launcherSession;
      next();
    });
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /v1/launcher/account/session returns launcher identity context', async () => {
    launcherServiceMock.getLauncherAccountSession.mockResolvedValue({
      authenticated: true,
      installationId: launcherSession.installationId,
      tokenId: launcherSession.tokenId,
      user: { id: 'user-1', email: 'user@example.com' },
      selectedServer: { id: 'server-1', slug: 'alpha' },
    });

    const response = await request(app.getHttpServer())
      .get('/v1/launcher/account/session')
      .expect(200);

    expect(response.body).toEqual(
      expect.objectContaining({
        authenticated: true,
        installationId: launcherSession.installationId,
      }),
    );
    expect(launcherServiceMock.getLauncherAccountSession).toHaveBeenCalledWith(
      launcherSession,
    );
  });

  it('GET /v1/launcher/account/servers returns playable server list', async () => {
    launcherServiceMock.listLauncherAccountServers.mockResolvedValue({
      selectedServerSlug: 'alpha',
      servers: [
        { id: 'server-1', slug: 'alpha', selected: true },
        { id: 'server-2', slug: 'beta', selected: false },
      ],
    });

    const response = await request(app.getHttpServer())
      .get('/v1/launcher/account/servers')
      .expect(200);

    expect(response.body).toEqual(
      expect.objectContaining({
        selectedServerSlug: 'alpha',
        servers: expect.arrayContaining([
          expect.objectContaining({ id: 'server-1' }),
          expect.objectContaining({ id: 'server-2' }),
        ]) as unknown,
      }),
    );
  });

  it('POST /v1/launcher/account/select-server validates payload and updates selected server', async () => {
    launcherServiceMock.selectLauncherAccountServer.mockResolvedValue({
      selectedServer: {
        id: 'server-2',
        slug: 'beta',
      },
    });

    const response = await request(app.getHttpServer())
      .post('/v1/launcher/account/select-server')
      .send({ serverSlug: 'beta' })
      .expect(201);

    expect(response.body).toEqual({
      selectedServer: {
        id: 'server-2',
        slug: 'beta',
      },
    });
    expect(
      launcherServiceMock.selectLauncherAccountServer,
    ).toHaveBeenCalledWith(launcherSession, { serverSlug: 'beta' });
  });

  it('POST /v1/launcher/account/select-server rejects invalid payload', async () => {
    await request(app.getHttpServer())
      .post('/v1/launcher/account/select-server')
      .send({ serverSlug: '' })
      .expect(400);
  });

  it('POST /v1/launcher/account/logout revokes current launcher session', async () => {
    launcherServiceMock.logoutLauncherAccount.mockResolvedValue({
      loggedOut: true,
    });

    const response = await request(app.getHttpServer())
      .post('/v1/launcher/account/logout')
      .expect(201);

    expect(response.body).toEqual({ loggedOut: true });
    expect(launcherServiceMock.logoutLauncherAccount).toHaveBeenCalledWith(
      launcherSession,
    );
  });

  it('GET /v1/launcher/profile/active resolves request origin for active profile', async () => {
    launcherServiceMock.getActiveProfile.mockResolvedValue({
      profileId: 'alpha-profile',
      version: 4,
    });

    const response = await request(app.getHttpServer())
      .get('/v1/launcher/profile/active')
      .set('host', 'launcher.example.com')
      .set('x-forwarded-proto', 'https')
      .expect(200);

    expect(response.body).toEqual({
      profileId: 'alpha-profile',
      version: 4,
    });
    expect(launcherServiceMock.getActiveProfile).toHaveBeenCalledWith(
      launcherSession,
      'https://launcher.example.com',
    );
  });

  it('GET /v1/launcher/locks/active/:version returns lock + signature headers', async () => {
    launcherServiceMock.getActiveLock.mockResolvedValue({
      lock: { profileId: 'alpha', version: 4 },
      signature: 'sig-1',
      signatureAlgorithm: 'ed25519',
      signatureKeyId: 'key-1',
      signatureInput: 'input-1',
      signedAt: '2026-03-19T00:00:00.000Z',
    });

    const response = await request(app.getHttpServer())
      .get('/v1/launcher/locks/active/4')
      .expect(200);

    expect(response.body).toEqual({ profileId: 'alpha', version: 4 });
    expect(response.headers['x-mvl-signature']).toBe('sig-1');
    expect(response.headers['x-mvl-signature-algorithm']).toBe('ed25519');
    expect(response.headers['x-mvl-signature-key-id']).toBe('key-1');
    expect(response.headers['x-mvl-signature-input']).toBe('input-1');
    expect(response.headers['x-mvl-signed-at']).toBe(
      '2026-03-19T00:00:00.000Z',
    );
    expect(launcherServiceMock.getActiveLock).toHaveBeenCalledWith(
      launcherSession,
      4,
    );
  });
});
