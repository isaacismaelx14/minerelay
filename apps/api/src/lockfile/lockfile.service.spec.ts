jest.mock('@minerelay/shared', () => ({
  ProfileLockSchema: { parse: (value: unknown) => value },
}));

import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../db/prisma.service';
import type { SigningService } from '../security/signing.service';
import { LockfileService } from './lockfile.service';

describe('LockfileService', () => {
  const lockJson = { profileId: 'profile-1', version: 4, items: [] };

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
  const signing = {
    signLockPayload: jest.fn().mockReturnValue({
      signature: 'sig',
      signatureAlgorithm: 'ed25519',
      signatureKeyId: 'key-1',
      signatureInput: 'input',
      signedAt: '2026-01-01T00:00:00.000Z',
    }),
  };

  const expectedLockQuery = {
    where: { serverId_version: { serverId: 'server-1', version: 4 } },
    select: { id: true, profileId: true, lockJson: true },
  };

  let service: LockfileService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.server.findUnique.mockResolvedValue({
      id: 'server-1',
      isPublic: true,
      isArchived: false,
      ownerUserId: null,
    });
    prisma.profileVersion.findUnique.mockResolvedValue({
      id: 7,
      profileId: 'profile-1',
      lockJson,
    });
    service = new LockfileService(
      prisma as unknown as PrismaService,
      signing as unknown as SigningService,
    );
  });

  describe('getAuthorizedServerLock', () => {
    it('loads the lock without repeating the server access lookup', async () => {
      const result = await service.getAuthorizedServerLock('server-1', 4);

      expect(prisma.profileVersion.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.profileVersion.findUnique).toHaveBeenCalledWith(
        expectedLockQuery,
      );
      expect(prisma.profileVersion.findFirst).not.toHaveBeenCalled();
      expect(prisma.server.findUnique).not.toHaveBeenCalled();
      expect(prisma.server.findFirst).not.toHaveBeenCalled();
      expect(result.lock).toEqual(lockJson);
      expect(result.signature).toBe('sig');
    });

    it('throws NotFound when the version does not exist', async () => {
      prisma.profileVersion.findUnique.mockResolvedValue(null);

      await expect(
        service.getAuthorizedServerLock('server-1', 4),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getLock', () => {
    it('still enforces server access for the public lock route', async () => {
      prisma.profileVersion.findFirst.mockResolvedValue({
        id: 7,
        serverId: 'server-1',
        lockJson,
      });
      prisma.server.findUnique.mockResolvedValue({
        id: 'server-1',
        isPublic: false,
        isArchived: false,
        ownerUserId: 'owner-1',
      });

      await expect(service.getLock('profile-1', 4)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });
});
