jest.mock('@minerelay/shared', () => ({
  ProfileMetadataResponseSchema: { parse: (value: unknown) => value },
  FancyMenuSettingsSchema: {
    safeParse: (value: unknown) =>
      value && typeof value === 'object'
        ? { success: true, data: value }
        : { success: false },
  },
}));

import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../db/prisma.service';
import type { SigningService } from '../security/signing.service';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  const fancyMenu = {
    enabled: true,
    mode: 'simple',
    playButtonLabel: 'Join',
    hideSingleplayer: true,
    hideMultiplayer: true,
    hideRealms: true,
  };

  const server = {
    id: 'server-1',
    name: 'Alpha',
    address: 'alpha.example.com',
    allowedMinecraftVersions: ['1.20.1'],
    fancyMenuEnabled: false,
    fancyMenuSettings: null,
    isPublic: true,
    isArchived: false,
    ownerUserId: 'owner-1',
  };

  const latest = {
    id: 101,
    profileId: 'profile-1',
    version: 3,
    minecraftVersion: '1.20.1',
    loader: 'fabric',
    loaderVersion: '0.15.0',
    lockUrl: 'https://api.example.com/v1/locks/profile-1/3',
    defaultServerName: null,
    defaultServerAddress: null,
    fancyMenuEnabled: false,
    fancyMenuSettings: fancyMenu,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const prisma = {
    server: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    profileVersion: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const config = { get: jest.fn() };
  const signing = { signProfileMetadata: jest.fn().mockReturnValue(null) };

  let service: ProfileService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.server.findUnique.mockResolvedValue(server);
    prisma.profileVersion.findFirst.mockResolvedValue(latest);
    service = new ProfileService(
      prisma as unknown as PrismaService,
      config as unknown as ConfigService,
      signing as unknown as SigningService,
    );
  });

  it('loads the server once with only the fields it needs', async () => {
    await service.getProfile('server-1');

    expect(prisma.server.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.server.findUnique).toHaveBeenCalledWith({
      where: { id: 'server-1' },
      select: {
        id: true,
        name: true,
        address: true,
        allowedMinecraftVersions: true,
        fancyMenuEnabled: true,
        fancyMenuSettings: true,
        isPublic: true,
        isArchived: true,
        ownerUserId: true,
      },
    });
  });

  it('does not load lockJson when a profile-level FancyMenu is configured', async () => {
    const result = await service.getProfile('server-1');

    expect(prisma.profileVersion.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.not.objectContaining({ lockJson: true }) as unknown,
      }),
    );
    expect(prisma.profileVersion.findUnique).not.toHaveBeenCalled();
    expect(result.fancyMenu).toEqual(fancyMenu);
    expect(result.serverName).toBe('Alpha');
    expect(result.profileId).toBe('profile-1');
  });

  it('loads lockJson only when it is the FancyMenu fallback', async () => {
    prisma.profileVersion.findFirst.mockResolvedValue({
      ...latest,
      fancyMenuSettings: null,
    });
    prisma.profileVersion.findUnique.mockResolvedValue({
      lockJson: { ...fancyMenu, playButtonLabel: 'From lock' },
    });

    const result = await service.getProfile('server-1');

    expect(prisma.profileVersion.findUnique).toHaveBeenCalledWith({
      where: { id: 101 },
      select: { lockJson: true },
    });
    expect(result.fancyMenu?.playButtonLabel).toBe('From lock');
  });

  it('rejects anonymous access to private servers without a second server query', async () => {
    prisma.server.findUnique.mockResolvedValue({ ...server, isPublic: false });

    await expect(service.getProfile('server-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.server.findUnique).toHaveBeenCalledTimes(1);
  });

  it('allows the owner of a private server without a membership query', async () => {
    prisma.server.findUnique.mockResolvedValue({ ...server, isPublic: false });

    await service.getProfile('server-1', undefined, 'owner-1');

    expect(prisma.server.findFirst).not.toHaveBeenCalled();
  });

  it('checks membership for other users of a private server', async () => {
    prisma.server.findUnique.mockResolvedValue({ ...server, isPublic: false });
    prisma.server.findFirst.mockResolvedValue(null);

    await expect(
      service.getProfile('server-1', undefined, 'stranger'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.server.findFirst).toHaveBeenCalledTimes(1);
  });

  it('treats archived servers as not available', async () => {
    prisma.server.findUnique.mockResolvedValue({ ...server, isArchived: true });

    await expect(service.getProfile('server-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
