import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { BetterAuthSessionService } from '../src/auth/auth-session.service';
import { ProfileController } from '../src/profile/profile.controller';
import { ProfileService } from '../src/profile/profile.service';

describe('ProfileController (e2e)', () => {
  let app: INestApplication<App>;

  const profileServiceMock = {
    getDefaultProfile: jest.fn(),
  };

  const authSessionMock = {
    getSession: jest.fn().mockResolvedValue(null),
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ProfileController],
      providers: [
        { provide: ProfileService, useValue: profileServiceMock },
        { provide: BetterAuthSessionService, useValue: authSessionMock },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('/v1/profile (GET)', async () => {
    profileServiceMock.getDefaultProfile.mockResolvedValue({
      profileId: 'mvl-main',
      version: 2,
      minecraftVersion: '1.21.1',
      loader: 'fabric',
      loaderVersion: '0.16.14',
      lockUrl: 'http://localhost:3000/v1/locks/mvl-main/2',
      serverName: 'MVL',
      serverAddress: 'localhost:25565',
      allowedMinecraftVersions: ['1.21.1'],
      fancyMenuEnabled: false,
      signature: null,
      signatureAlgorithm: null,
      signatureKeyId: null,
      signatureInput: null,
      signedAt: null,
    });

    const response = await request(app.getHttpServer())
      .get('/v1/profile')
      .expect(200);

    const body = response.body as Record<string, unknown>;

    expect(typeof body.profileId).toBe('string');
    expect(typeof body.version).toBe('number');
    expect(typeof body.lockUrl).toBe('string');
    expect(typeof body.serverName).toBe('string');
    expect(typeof body.serverAddress).toBe('string');
  });
});
