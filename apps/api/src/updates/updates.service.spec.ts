jest.mock('@minerelay/shared', () => ({
  UpdatesResponseSchema: { parse: (value: unknown) => value },
}));

import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../db/prisma.service';
import { UpdatesService } from './updates.service';

describe('UpdatesService', () => {
  const prisma = {
    server: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    profileVersion: {
      findFirst: jest.fn(),
    },
  };

  let service: UpdatesService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.server.findUnique.mockResolvedValue({
      id: 'server-1',
      isPublic: true,
      isArchived: false,
      ownerUserId: null,
    });
    service = new UpdatesService(prisma as unknown as PrismaService);
  });

  it('selects only the version and summary columns of the latest version', async () => {
    prisma.profileVersion.findFirst.mockResolvedValue({
      version: 4,
      summaryAdd: 1,
      summaryRemove: 2,
      summaryUpdate: 3,
      summaryKeep: 4,
    });

    const result = await service.getUpdates('server-1', 3);

    expect(prisma.profileVersion.findFirst).toHaveBeenCalledWith({
      where: { serverId: 'server-1' },
      orderBy: { version: 'desc' },
      select: {
        version: true,
        summaryAdd: true,
        summaryRemove: true,
        summaryUpdate: true,
        summaryKeep: true,
      },
    });
    expect(result).toEqual({
      hasUpdates: true,
      from: 3,
      to: 4,
      summary: { add: 1, remove: 2, update: 3, keep: 4 },
    });
  });

  it('throws NotFound when the server has no versions', async () => {
    prisma.profileVersion.findFirst.mockResolvedValue(null);

    await expect(service.getUpdates('server-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
