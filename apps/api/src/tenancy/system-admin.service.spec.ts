import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SystemRole } from '@prisma/client';
import { SystemAdminService } from './system-admin.service';

describe('SystemAdminService', () => {
  function createService() {
    const prisma = {
      userSystemRole: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        upsert: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn(),
      },
      systemSetting: {
        upsert: jest.fn(),
      },
      allowlistEntry: {
        findMany: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      user: {
        findMany: jest.fn(),
      },
    };

    const service = new SystemAdminService(prisma as never);
    return { service, prisma };
  }

  it('denies system read access without system role', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findMany.mockResolvedValue([]);

    await expect(service.ensureSystemReader('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects allowlist creation without email or discord id', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findFirst.mockResolvedValue({ id: 'role-1' });

    await expect(
      service.createAllowlistEntry('owner-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates settings only for system owners', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.updateSettings('user-1', { defaultServerLimit: 10 }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.userSystemRole.findFirst.mockResolvedValueOnce({ id: 'role-1' });
    prisma.systemSetting.upsert.mockResolvedValue({
      id: 'global',
      defaultServerLimit: 10,
      featureDiscordAutoInviteEnabled: true,
      featurePublicServerJoinEnabled: false,
      inviteLinkTtlHours: 168,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = await service.updateSettings('owner-1', {
      defaultServerLimit: 10,
    });

    expect(updated.defaultServerLimit).toBe(10);
  });

  it('assigns system roles with owner permissions', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findFirst.mockResolvedValue({ id: 'role-owner' });
    prisma.userSystemRole.upsert.mockResolvedValue({
      id: 'role-2',
      userId: 'target-user',
      role: SystemRole.support_readonly,
      createdByUserId: 'owner-1',
      createdAt: new Date(),
    });

    const result = await service.assignSystemRole('owner-1', {
      userId: 'target-user',
      role: SystemRole.support_readonly,
    });

    expect(result.role).toBe(SystemRole.support_readonly);
  });

  it('revokes a non-owner role', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findFirst.mockResolvedValue({ id: 'role-owner' });
    prisma.userSystemRole.deleteMany.mockResolvedValue({ count: 1 });

    const result = await service.revokeSystemRole('owner-1', {
      userId: 'target-user',
      role: SystemRole.support_readonly,
    });

    expect(result).toEqual({ revoked: true });
  });

  it('prevents revoking the last system owner', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findFirst
      .mockResolvedValueOnce({ id: 'role-owner' })
      .mockResolvedValueOnce({ id: 'target-owner-role' });
    prisma.userSystemRole.count.mockResolvedValue(1);

    await expect(
      service.revokeSystemRole('owner-1', {
        userId: 'owner-1',
        role: SystemRole.system_owner,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('searches users for system owner review', async () => {
    const { service, prisma } = createService();
    prisma.userSystemRole.findMany.mockResolvedValue([
      { role: SystemRole.system_owner },
    ]);
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'user-1',
        email: 'user@example.com',
        name: 'User',
        username: 'user',
        displayUsername: 'User',
      },
    ]);

    const users = await service.searchUsers('owner-1', 'user');
    expect(users).toHaveLength(1);
  });
});
