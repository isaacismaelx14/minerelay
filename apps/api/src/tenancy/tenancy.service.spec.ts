import { ForbiddenException } from '@nestjs/common';
import {
  ServerInvitationStatus,
  ServerInvitationType,
  ServerMemberRole,
} from '@prisma/client';
import { TenancyService } from './tenancy.service';

describe('TenancyService', () => {
  const user = {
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

  function createMocks() {
    const tx = {
      member: {
        upsert: jest.fn(),
      },
      serverPlayer: {
        upsert: jest.fn(),
      },
      serverInvitation: {
        update: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
    };

    const prisma = {
      server: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      member: {
        findMany: jest.fn(),
      },
      systemSetting: {
        findUnique: jest.fn(),
      },
      serverInvitation: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      serverPlayer: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      userPreference: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
      },
      appSetting: {
        findUnique: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
      session: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((callback: (trx: typeof tx) => unknown) =>
        callback(tx),
      ),
    };

    const system = {
      getSettings: jest.fn(),
      isSystemOwner: jest.fn(),
      getSystemRoles: jest.fn().mockResolvedValue([]),
    };

    const discord = {
      tryAutoInvite: jest.fn().mockResolvedValue(undefined),
    };

    const launcherSecurity = {
      issuePairingClaim: jest.fn(),
    };

    const service = new TenancyService(
      prisma as never,
      system as never,
      discord as never,
      launcherSecurity as never,
    );

    return {
      service,
      prisma,
      tx,
      system,
      discord,
      launcherSecurity,
    };
  }

  it('prevents admin members from inviting admin role users', async () => {
    const { service, prisma } = createMocks();

    prisma.server.findUnique.mockResolvedValue({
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
        members: [{ role: ServerMemberRole.admin }],
      },
      players: [{ id: 'player-1' }],
    });

    prisma.systemSetting.findUnique.mockResolvedValue({
      inviteLinkTtlHours: 168,
    });

    await expect(
      service.createInvite('alpha', user as never, {
        type: ServerInvitationType.link,
        role: ServerMemberRole.admin,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('accepts link invite and applies membership/player state', async () => {
    const { service, prisma, tx, discord } = createMocks();

    prisma.serverInvitation.findFirst.mockResolvedValue({
      id: 'invite-1',
      serverId: 'server-1',
      inviterUserId: 'owner-1',
      type: ServerInvitationType.link,
      status: ServerInvitationStatus.pending,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      role: ServerMemberRole.guest,
      addAsPlayer: true,
      playerOnly: false,
      targetUserId: null,
      targetUsername: null,
    });

    prisma.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      ownerUserId: 'owner-1',
      organizationId: 'org-1',
      isArchived: false,
    });

    const result = await service.acceptInvite(user as never, {
      token: 'token-value',
    });

    expect(result.accepted).toBe(true);
    expect(result.serverSlug).toBe('alpha');
    expect(tx.serverPlayer.upsert).toHaveBeenCalledTimes(1);
    expect(tx.member.upsert).toHaveBeenCalledTimes(1);
    expect(tx.serverInvitation.update).toHaveBeenCalledTimes(1);
    expect(discord.tryAutoInvite).toHaveBeenCalledWith({
      serverId: 'server-1',
      targetUserId: 'user-1',
      actorUserId: 'user-1',
      trigger: 'invite_accept',
    });
  });

  it('refuses a link invite accepted by id without its token', async () => {
    const { service, prisma, tx } = createMocks();

    prisma.serverInvitation.findUnique.mockResolvedValue({
      id: 'invite-1',
      serverId: 'server-1',
      inviterUserId: 'owner-1',
      type: ServerInvitationType.link,
      status: ServerInvitationStatus.pending,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      role: ServerMemberRole.guest,
      addAsPlayer: true,
      playerOnly: false,
      targetUserId: null,
      targetUsername: null,
      tokenHash: 'stored-hash',
    });

    await expect(
      service.acceptInvite(user as never, { invitationId: 'invite-1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.member.upsert).not.toHaveBeenCalled();
    expect(tx.serverPlayer.upsert).not.toHaveBeenCalled();
  });

  it('enforces server limits using owned + admin memberships', async () => {
    const { service, prisma, system } = createMocks();

    system.getSettings.mockResolvedValue({ defaultServerLimit: 2 });
    system.isSystemOwner.mockResolvedValue(false);

    prisma.server.findMany.mockResolvedValue([{ id: 'server-a' }]);
    prisma.member.findMany.mockResolvedValue([
      {
        organization: {
          server: {
            id: 'server-b',
          },
        },
      },
    ]);

    await expect(
      service.ensureWithinServerLimit('user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks public join when feature flag is disabled', async () => {
    const { service, prisma, system } = createMocks();

    prisma.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      isPublic: true,
      isArchived: false,
    });
    system.getSettings.mockResolvedValue({
      featurePublicServerJoinEnabled: false,
    });

    await expect(
      service.joinPublicServer(user as never, 'server-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('prevents non-owner admins from removing admins from player roster', async () => {
    const { service, prisma } = createMocks();

    prisma.server.findUnique
      .mockResolvedValueOnce({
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
          members: [{ role: ServerMemberRole.admin }],
        },
        players: [{ id: 'player-1' }],
      })
      .mockResolvedValueOnce({
        id: 'server-1',
        ownerUserId: 'owner-1',
        organization: {
          members: [{ role: ServerMemberRole.admin }],
        },
      });

    await expect(
      service.removePlayer('alpha', user as never, 'target-user-id'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('enforces server limit when promoting a user to admin', async () => {
    const { service, prisma, system } = createMocks();

    prisma.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      address: 'alpha.example.com',
      ownerUserId: 'owner-1',
      isArchived: false,
      isPublic: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      organizationId: 'org-1',
      organization: {
        members: [{ role: ServerMemberRole.owner }],
      },
      players: [{ id: 'player-1' }],
    });
    system.getSettings.mockResolvedValue({ defaultServerLimit: 1 });
    system.isSystemOwner.mockResolvedValue(false);
    prisma.server.findMany.mockResolvedValue([{ id: 'other-server' }]);
    prisma.member.findMany.mockResolvedValue([]);

    await expect(
      service.updateMemberRole('alpha', user as never, 'target-user-id', {
        role: ServerMemberRole.admin,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('archives server only for owners', async () => {
    const { service, prisma } = createMocks();

    prisma.server.findUnique.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      address: 'alpha.example.com',
      ownerUserId: user.id,
      isArchived: false,
      isPublic: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      organization: {
        members: [],
      },
      players: [{ id: 'player-1' }],
    });
    prisma.server.update.mockResolvedValue({
      id: 'server-1',
      slug: 'alpha',
      name: 'Alpha',
      isArchived: true,
      archivedAt: new Date(),
    });

    const result = await service.updateArchiveStatus('alpha', user as never, {
      isArchived: true,
    });

    expect(result.isArchived).toBe(true);
    expect(prisma.server.update).toHaveBeenCalledTimes(1);
    expect(prisma.auditEvent.create).toHaveBeenCalledTimes(1);
  });

  it('allows support/system users to list all servers in read-only mode', async () => {
    const { service, prisma, system } = createMocks();
    system.getSystemRoles.mockResolvedValue(['support_readonly']);
    prisma.server.findMany.mockResolvedValue([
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
        organization: { id: 'org-1', members: [] },
        players: [],
      },
    ]);

    const result = (await service.listServers('support-user')) as Array<{
      systemReadOnly?: boolean;
    }>;

    expect(prisma.server.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.any(Object) as unknown,
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0]!.systemReadOnly).toBe(true);
  });
});
