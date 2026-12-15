import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import {
  Member,
  Prisma,
  Server,
  ServerInvitationStatus,
  ServerInvitationType,
  ServerMemberRole,
} from '@prisma/client';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PrismaService } from '../db/prisma.service';
import type {
  AuthenticatedSession,
  AuthenticatedUser,
} from '../auth/auth-request.types';
import {
  BUILT_IN_MEMBER_ROLES,
  DEFAULT_INVITE_TTL_HOURS,
  DEFAULT_SERVER_LIMIT,
  isBuiltInMemberRole,
  normalizeServerSlug,
  normalizeUsername,
} from './tenancy.constants';
import {
  AcceptServerInviteDto,
  CreateAccountPairingClaimDto,
  CreateServerDto,
  CreateServerInviteDto,
  SwitchServerDto,
  TransferOwnershipDto,
  UpdateMemberRoleDto,
  UpdateServerArchiveDto,
  UpdateServerVisibilityDto,
} from './tenancy.dto';
import { SystemAdminService } from './system-admin.service';
import { DiscordAutoInviteService } from './discord-auto-invite.service';
import { LauncherSecurityUseCases } from '../launcher-security/application/launcher-security.use-cases';

const GLOBAL_APP_SETTINGS_ID = 'global';

export type ServerAccessContext = {
  server: Server;
  memberRole: ServerMemberRole | null;
  isOwner: boolean;
  isPlayer: boolean;
  isSystemReadOnly: boolean;
};

@Injectable()
export class TenancyService {
  private readonly logger = new Logger(TenancyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly system: SystemAdminService,
    private readonly discordInvites: DiscordAutoInviteService,
    private readonly launcherSecurity: LauncherSecurityUseCases,
  ) {}

  async listServers(userId: string) {
    const hasSystemReadAll = await this.hasSystemReadAllAccess(userId);
    const servers = await this.prisma.server.findMany({
      ...(hasSystemReadAll
        ? {}
        : {
            where: {
              OR: [
                { ownerUserId: userId },
                {
                  organization: {
                    members: {
                      some: { userId },
                    },
                  },
                },
                {
                  players: {
                    some: { userId },
                  },
                },
              ],
            },
          }),
      include: {
        organization: {
          select: {
            id: true,
            members: {
              where: { userId },
              select: { role: true },
            },
          },
        },
        players: {
          where: { userId },
          select: { id: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return servers.map((server) => {
      const role = this.resolveRoleForServer(server, userId);
      const isPlayer =
        server.ownerUserId === userId || (server.players?.length ?? 0) > 0;
      return {
        id: server.id,
        slug: server.slug,
        name: server.name,
        address: server.address,
        isArchived: server.isArchived,
        isPublic: server.isPublic,
        role,
        isPlayer,
        playerOnly: !role && isPlayer,
        systemReadOnly: hasSystemReadAll && !role && !isPlayer,
      };
    });
  }

  async getLauncherAccountIdentity(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        displayUsername: true,
        image: true,
      },
    });
    if (!user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
      displayUsername: user.displayUsername,
      image: user.image,
    };
  }

  async listPlayableServersForLauncher(userId: string) {
    const servers = await this.prisma.server.findMany({
      where: {
        isArchived: false,
        OR: [{ ownerUserId: userId }, { players: { some: { userId } } }],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        address: true,
      },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
    });

    return servers.map((server) => ({
      id: server.id,
      slug: server.slug ?? server.id,
      name: server.name,
      address: server.address,
    }));
  }

  async resolvePlayableServerForLauncherBySlug(userId: string, slug: string) {
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      return null;
    }

    const server = await this.prisma.server.findFirst({
      where: {
        slug: cleanSlug,
        isArchived: false,
        OR: [{ ownerUserId: userId }, { players: { some: { userId } } }],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        address: true,
      },
    });

    if (!server) {
      return null;
    }

    return {
      id: server.id,
      slug: server.slug ?? server.id,
      name: server.name,
      address: server.address,
    };
  }

  async resolvePlayableServerForLauncherById(userId: string, serverId: string) {
    const cleanServerId = serverId.trim();
    if (!cleanServerId) {
      return null;
    }

    const server = await this.prisma.server.findFirst({
      where: {
        id: cleanServerId,
        isArchived: false,
        OR: [{ ownerUserId: userId }, { players: { some: { userId } } }],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        address: true,
      },
    });

    if (!server) {
      return null;
    }

    return {
      id: server.id,
      slug: server.slug ?? server.id,
      name: server.name,
      address: server.address,
    };
  }

  async createServer(user: AuthenticatedUser, payload: CreateServerDto) {
    await this.ensureWithinServerLimit(user.id);

    const rawSlug = payload.slug || payload.name;
    const baseSlug = normalizeServerSlug(rawSlug);
    if (!baseSlug) {
      throw new BadRequestException(
        'Server slug/name must include letters or numbers.',
      );
    }

    const now = new Date();

    const appDefaults = await this.prisma.appSetting.findUnique({
      where: { id: GLOBAL_APP_SETTINGS_ID },
    });

    const allowedMinecraftVersions = Array.from(
      new Set(
        (
          payload.allowedMinecraftVersions ||
          appDefaults?.supportedMinecraftVersions ||
          []
        )
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    );

    for (let index = 0; index < 200; index += 1) {
      const slug = index === 0 ? baseSlug : `${baseSlug}-${index + 1}`;
      try {
        return await this.prisma.$transaction(async (tx) => {
          const organizationId = randomUUID();
          const organization = await tx.organization.create({
            data: {
              id: organizationId,
              name: payload.name.trim(),
              slug,
              createdAt: now,
            },
          });

          await tx.member.create({
            data: {
              id: randomUUID(),
              organizationId: organization.id,
              userId: user.id,
              role: ServerMemberRole.owner,
              createdAt: now,
            },
          });

          const profileId = `${slug}-main`;
          const server = await tx.server.create({
            data: {
              organizationId: organization.id,
              slug,
              name: payload.name.trim(),
              address: payload.address.trim(),
              profileId,
              ownerUserId: user.id,
              allowedMinecraftVersions,
            },
          });

          await tx.serverPlayer.create({
            data: {
              id: randomUUID(),
              serverId: server.id,
              userId: user.id,
              source: 'owner-bootstrap',
            },
          });

          await tx.serverSetting.create({
            data: {
              serverId: server.id,
              supportedMinecraftVersions:
                appDefaults?.supportedMinecraftVersions ??
                allowedMinecraftVersions,
              supportedPlatforms: appDefaults?.supportedPlatforms ?? ['fabric'],
              releaseMajor: appDefaults?.releaseMajor ?? 1,
              releaseMinor: appDefaults?.releaseMinor ?? 0,
              releasePatch: appDefaults?.releasePatch ?? 0,
              publishDraft: Prisma.DbNull,
            },
          });

          await tx.auditEvent.create({
            data: {
              serverId: server.id,
              actorUserId: user.id,
              action: 'server_created',
              entityType: 'server',
              entityId: server.id,
              details: {
                slug,
                name: server.name,
              },
            },
          });

          return {
            id: server.id,
            slug: server.slug,
            name: server.name,
            address: server.address,
          };
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          continue;
        }
        throw error;
      }
    }
    throw new BadRequestException('Unable to allocate a unique server slug.');
  }

  async switchActiveServer(
    user: AuthenticatedUser,
    session: AuthenticatedSession,
    payload: SwitchServerDto,
  ) {
    const access = await this.resolveServerAccess(payload.serverSlug, user.id);
    this.assertServerActive(
      access,
      'Archived servers cannot be set as active.',
    );

    await this.prisma.userPreference.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        lastActiveServerId: access.server.id,
      },
      update: {
        lastActiveServerId: access.server.id,
      },
    });

    if (session.id && access.server.organizationId) {
      await this.prisma.session.updateMany({
        where: {
          id: session.id,
          userId: user.id,
        },
        data: {
          activeOrganizationId: access.server.organizationId,
        },
      });
    }

    return {
      activeServer: {
        id: access.server.id,
        slug: access.server.slug,
        name: access.server.name,
      },
    };
  }

  async getActiveServer(
    user: AuthenticatedUser,
    session: AuthenticatedSession,
  ) {
    const preference = await this.prisma.userPreference.findUnique({
      where: { userId: user.id },
      select: { lastActiveServerId: true },
    });

    const server = await this.resolveActiveServer({
      userId: user.id,
      preferredServerId: preference?.lastActiveServerId ?? null,
      activeOrganizationId: session.activeOrganizationId ?? null,
    });

    if (!server) {
      return { activeServer: null };
    }

    return {
      activeServer: {
        id: server.id,
        slug: server.slug,
        name: server.name,
      },
    };
  }

  async createAccountPairingClaim(
    user: AuthenticatedUser,
    session: AuthenticatedSession,
    payload: CreateAccountPairingClaimDto,
  ) {
    const access = await this.resolvePairingTargetServer({
      userId: user.id,
      activeOrganizationId: session.activeOrganizationId ?? null,
      requestedSlug: payload.serverSlug?.trim() || null,
    });
    this.assertServerActive(
      access,
      'Archived servers do not support launcher pairing claims.',
    );

    if (!access.isPlayer) {
      throw new ForbiddenException(
        'Launcher pairing claim requires player membership on the server.',
      );
    }

    const normalizedApiBase = this.normalizeApiBaseUrl(payload.apiBaseUrl);
    const claim = await this.launcherSecurity.issuePairingClaim({
      issuedBy: 'account-portal',
      issuedByUserId: user.id,
      targetUserId: user.id,
      serverId: access.server.id,
      apiBaseUrl: normalizedApiBase,
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: access.server.id,
        actorUserId: user.id,
        action: 'launcher_pairing_claim_issued',
        entityType: 'launcher_pairing_claim',
        entityId: claim.claimId,
        details: {
          source: 'account_portal',
        },
      },
    });

    return claim;
  }

  async getServerOverview(serverSlug: string, userId: string) {
    const access = await this.resolveServerAccess(serverSlug, userId);

    if (!access.memberRole && !access.isSystemReadOnly) {
      throw new ForbiddenException(
        'Player-only users cannot access admin overview.',
      );
    }

    return {
      id: access.server.id,
      slug: access.server.slug,
      name: access.server.name,
      address: access.server.address,
      role: access.memberRole,
      isArchived: access.server.isArchived,
      isPublic: access.server.isPublic,
      systemReadOnly: access.isSystemReadOnly,
      createdAt: access.server.createdAt,
      updatedAt: access.server.updatedAt,
    };
  }

  async listServerMembers(serverSlug: string, userId: string) {
    const access = await this.resolveServerAccess(serverSlug, userId);

    if (!access.memberRole && !access.isSystemReadOnly) {
      throw new ForbiddenException(
        'Player-only users cannot access member management.',
      );
    }

    const server = await this.prisma.server.findUnique({
      where: { id: access.server.id },
      include: {
        organization: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    email: true,
                    name: true,
                    username: true,
                    displayUsername: true,
                  },
                },
              },
            },
          },
        },
        players: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
                username: true,
                displayUsername: true,
              },
            },
          },
        },
      },
    });

    if (!server) {
      throw new NotFoundException('Server not found.');
    }

    const playersByUserId = new Set(
      server.players.map((entry) => entry.userId),
    );

    const members = (server.organization?.members ?? []).map((member) => ({
      id: member.id,
      userId: member.userId,
      role: this.safeRole(member.role),
      isPlayer: playersByUserId.has(member.userId),
      user: member.user,
      createdAt: member.createdAt,
    }));

    const playerOnly = server.players
      .filter(
        (entry) =>
          !members.some((member) => member.userId === entry.userId) &&
          entry.userId !== server.ownerUserId,
      )
      .map((entry) => ({
        id: entry.id,
        userId: entry.userId,
        role: null,
        isPlayer: true,
        user: entry.user,
        createdAt: entry.createdAt,
      }));

    return {
      server: {
        id: server.id,
        slug: server.slug,
        name: server.name,
        systemReadOnly: access.isSystemReadOnly,
      },
      members: [...members, ...playerOnly],
    };
  }

  async createInvite(
    serverSlug: string,
    actor: AuthenticatedUser,
    payload: CreateServerInviteDto,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    this.assertServerActive(access, 'Archived servers cannot create invites.');
    this.assertCanInvite(access);

    const invitationType = payload.type ?? ServerInvitationType.username;
    const inviteTtlHours = await this.getInviteTtlHours();
    const expiresAt = new Date(Date.now() + inviteTtlHours * 60 * 60 * 1000);

    const role = this.resolveInviteRole(payload, access);
    const addAsPlayer = this.resolveInvitePlayerFlag(payload, role);

    const inviteData: Prisma.ServerInvitationUncheckedCreateInput = {
      id: randomUUID(),
      serverId: access.server.id,
      inviterUserId: actor.id,
      type: invitationType,
      status: ServerInvitationStatus.pending,
      expiresAt,
      role,
      addAsPlayer,
      playerOnly: payload.playerOnly === true,
    };

    let inviteToken: string | null = null;

    if (invitationType === ServerInvitationType.username) {
      const username = normalizeUsername(payload.targetUsername || '');
      if (!username) {
        throw new BadRequestException(
          'Username invite requires a valid username; otherwise use invite link.',
        );
      }

      const targetUser = await this.prisma.user.findUnique({
        where: { username },
        select: { id: true },
      });
      if (!targetUser) {
        throw new BadRequestException('Username not found, use invite link.');
      }

      inviteData.targetUsername = username;
      inviteData.targetUserId = targetUser.id;
    } else {
      inviteToken = randomBytes(24).toString('base64url');
      inviteData.tokenHash = this.hashInviteToken(inviteToken);
    }

    const invitation = await this.prisma.serverInvitation.create({
      data: inviteData,
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: access.server.id,
        actorUserId: actor.id,
        action: 'server_invite_created',
        entityType: 'server_invitation',
        entityId: invitation.id,
        details: {
          type: invitation.type,
          role: invitation.role,
          playerOnly: invitation.playerOnly,
          addAsPlayer: invitation.addAsPlayer,
          targetUserId: invitation.targetUserId,
          targetUsername: invitation.targetUsername,
        },
      },
    });

    return {
      id: invitation.id,
      type: invitation.type,
      role: invitation.role,
      playerOnly: invitation.playerOnly,
      addAsPlayer: invitation.addAsPlayer,
      expiresAt: invitation.expiresAt,
      inviteToken,
    };
  }

  async listInvites(serverSlug: string, actorUserId: string) {
    const access = await this.resolveServerAccess(serverSlug, actorUserId);
    this.assertServerActive(access, 'Archived servers cannot list invites.');
    this.assertCanInvite(access);

    return this.prisma.serverInvitation.findMany({
      where: {
        serverId: access.server.id,
        status: ServerInvitationStatus.pending,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeInvite(
    serverSlug: string,
    actorUserId: string,
    inviteId: string,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actorUserId);
    this.assertServerActive(access, 'Archived servers cannot revoke invites.');
    this.assertCanInvite(access);

    const invitation = await this.prisma.serverInvitation.findUnique({
      where: { id: inviteId },
    });
    if (!invitation || invitation.serverId !== access.server.id) {
      throw new NotFoundException('Invitation not found.');
    }

    if (invitation.role === ServerMemberRole.admin && !access.isOwner) {
      throw new ForbiddenException('Only owners can revoke admin invitations.');
    }

    const result = await this.prisma.serverInvitation.updateMany({
      where: {
        id: inviteId,
        status: ServerInvitationStatus.pending,
        revokedAt: null,
      },
      data: {
        status: ServerInvitationStatus.revoked,
        revokedAt: new Date(),
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: access.server.id,
        actorUserId,
        action: 'server_invite_revoked',
        entityType: 'server_invitation',
        entityId: inviteId,
        details: { revoked: result.count > 0 },
      },
    });

    return { revoked: result.count > 0 };
  }

  async acceptInvite(user: AuthenticatedUser, payload: AcceptServerInviteDto) {
    const now = new Date();

    if (!payload.invitationId && !payload.token) {
      throw new BadRequestException('Provide invitationId or token.');
    }

    const invitation = await this.resolveInvitationToAccept(payload);
    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }

    // A link invite is a bearer secret: knowing its id is not proof that the
    // caller received the link.
    if (invitation.type === ServerInvitationType.link && !payload.token) {
      throw new ForbiddenException(
        'Invite links must be accepted with their token.',
      );
    }

    if (invitation.status !== ServerInvitationStatus.pending) {
      throw new BadRequestException('Invitation is no longer pending.');
    }

    if (
      invitation.revokedAt ||
      invitation.expiresAt.getTime() <= now.getTime()
    ) {
      throw new BadRequestException('Invitation has expired.');
    }

    if (
      invitation.type === ServerInvitationType.username &&
      invitation.targetUserId &&
      invitation.targetUserId !== user.id
    ) {
      throw new ForbiddenException(
        'This invitation is assigned to another user.',
      );
    }

    if (
      invitation.type === ServerInvitationType.username &&
      invitation.targetUsername
    ) {
      if (!user.username) {
        throw new BadRequestException(
          'Your account is missing a username. Use invite link instead.',
        );
      }
      if (normalizeUsername(user.username) !== invitation.targetUsername) {
        throw new ForbiddenException(
          'This invitation is assigned to another username.',
        );
      }
    }

    const server = await this.prisma.server.findUnique({
      where: { id: invitation.serverId },
      select: {
        id: true,
        slug: true,
        ownerUserId: true,
        organizationId: true,
        isArchived: true,
      },
    });
    if (!server || server.isArchived) {
      throw new NotFoundException('Server not available.');
    }

    await this.prisma.$transaction(async (tx) => {
      if (
        invitation.playerOnly ||
        invitation.addAsPlayer ||
        invitation.role === ServerMemberRole.admin
      ) {
        await tx.serverPlayer.upsert({
          where: {
            serverId_userId: {
              serverId: server.id,
              userId: user.id,
            },
          },
          create: {
            id: randomUUID(),
            serverId: server.id,
            userId: user.id,
            invitedByUserId: invitation.inviterUserId,
            source:
              invitation.type === ServerInvitationType.link
                ? 'link-invite'
                : 'username-invite',
          },
          update: {},
        });
      }

      if (!invitation.playerOnly && invitation.role) {
        if (!server.organizationId) {
          throw new BadRequestException(
            'Server organization is not initialized. Please contact support.',
          );
        }

        await tx.member.upsert({
          where: {
            organizationId_userId: {
              organizationId: server.organizationId,
              userId: user.id,
            },
          },
          create: {
            id: randomUUID(),
            organizationId: server.organizationId,
            userId: user.id,
            role: invitation.role,
            createdAt: now,
          },
          update: {
            role: invitation.role,
          },
        });
      }

      await tx.serverInvitation.update({
        where: { id: invitation.id },
        data: {
          status: ServerInvitationStatus.accepted,
          acceptedAt: now,
          acceptedByUserId: user.id,
        },
      });

      await tx.auditEvent.create({
        data: {
          serverId: server.id,
          actorUserId: user.id,
          action: 'server_invite_accepted',
          entityType: 'server_invitation',
          entityId: invitation.id,
          details: {
            role: invitation.role,
            playerOnly: invitation.playerOnly,
            type: invitation.type,
          },
        },
      });
    });

    this.discordInvites
      .tryAutoInvite({
        serverId: invitation.serverId,
        targetUserId: user.id,
        actorUserId: user.id,
        trigger: 'invite_accept',
      })
      .catch((err) => {
        this.logger.error(
          `Failed to auto-invite user ${user.id} to server ${invitation.serverId} on invite_accept`,
          err,
        );
      });

    return {
      accepted: true,
      serverId: invitation.serverId,
      serverSlug: server.slug,
      role: invitation.role,
      playerOnly: invitation.playerOnly,
    };
  }

  async joinPublicServer(user: AuthenticatedUser, serverId: string) {
    const [server, systemSettings] = await Promise.all([
      this.prisma.server.findUnique({
        where: { id: serverId },
        select: {
          id: true,
          name: true,
          slug: true,
          isPublic: true,
          isArchived: true,
        },
      }),
      this.system.getSettings(),
    ]);

    if (!server || server.isArchived) {
      throw new NotFoundException('Server not found.');
    }

    if (!systemSettings.featurePublicServerJoinEnabled) {
      throw new ForbiddenException('Public server join is currently disabled.');
    }

    if (!server.isPublic) {
      throw new ForbiddenException('Server is private.');
    }

    await this.prisma.serverPlayer.upsert({
      where: {
        serverId_userId: {
          serverId: server.id,
          userId: user.id,
        },
      },
      create: {
        id: randomUUID(),
        serverId: server.id,
        userId: user.id,
        source: 'public-server-id',
      },
      update: {},
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: server.id,
        actorUserId: user.id,
        action: 'public_server_joined',
        entityType: 'server',
        entityId: server.id,
      },
    });

    void this.discordInvites.tryAutoInvite({
      serverId: server.id,
      targetUserId: user.id,
      actorUserId: user.id,
      trigger: 'public_join',
    });

    return {
      joined: true,
      server: {
        id: server.id,
        slug: server.slug,
        name: server.name,
      },
    };
  }

  async updateMemberRole(
    serverSlug: string,
    actor: AuthenticatedUser,
    targetUserId: string,
    payload: UpdateMemberRoleDto,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    this.assertServerActive(
      access,
      'Archived servers cannot update server memberships.',
    );
    this.assertCanManageMembers(access);

    const server = await this.prisma.server.findUnique({
      where: { id: access.server.id },
      include: {
        organization: {
          include: {
            members: {
              where: {
                userId: targetUserId,
              },
            },
          },
        },
      },
    });

    if (!server) {
      throw new NotFoundException('Server not found.');
    }

    if (!server.organizationId) {
      throw new BadRequestException('Server organization is not configured.');
    }

    if (targetUserId === server.ownerUserId) {
      throw new ForbiddenException(
        'Owner role cannot be changed here. Use ownership transfer.',
      );
    }

    const existing = server.organization?.members[0] ?? null;
    const desiredRole = payload.role ?? null;

    if (desiredRole === ServerMemberRole.owner) {
      throw new BadRequestException(
        'Owner role can only be changed via transfer.',
      );
    }

    if (!access.isOwner) {
      if (existing?.role === ServerMemberRole.admin) {
        throw new ForbiddenException(
          'Admins cannot modify other admin members.',
        );
      }

      if (desiredRole === ServerMemberRole.admin) {
        throw new ForbiddenException('Only owners can grant admin role.');
      }
    }

    if (
      desiredRole === ServerMemberRole.admin &&
      existing?.role !== ServerMemberRole.admin
    ) {
      await this.ensureWithinServerLimit(targetUserId);
    }

    await this.prisma.$transaction(async (tx) => {
      if (desiredRole) {
        await tx.member.upsert({
          where: {
            organizationId_userId: {
              organizationId: server.organizationId as string,
              userId: targetUserId,
            },
          },
          create: {
            id: randomUUID(),
            organizationId: server.organizationId as string,
            userId: targetUserId,
            role: desiredRole,
            createdAt: new Date(),
          },
          update: {
            role: desiredRole,
          },
        });

        if (desiredRole === ServerMemberRole.admin) {
          await tx.serverPlayer.upsert({
            where: {
              serverId_userId: {
                serverId: server.id,
                userId: targetUserId,
              },
            },
            create: {
              id: randomUUID(),
              serverId: server.id,
              userId: targetUserId,
              invitedByUserId: actor.id,
              source: 'admin-role',
            },
            update: {},
          });
        }
      } else {
        await tx.member.deleteMany({
          where: {
            organizationId: server.organizationId as string,
            userId: targetUserId,
          },
        });
      }

      if (payload.addAsPlayer === true) {
        await tx.serverPlayer.upsert({
          where: {
            serverId_userId: {
              serverId: server.id,
              userId: targetUserId,
            },
          },
          create: {
            id: randomUUID(),
            serverId: server.id,
            userId: targetUserId,
            invitedByUserId: actor.id,
            source: 'member-update',
          },
          update: {},
        });
      }

      await tx.auditEvent.create({
        data: {
          serverId: server.id,
          actorUserId: actor.id,
          action: 'server_member_role_updated',
          entityType: 'user',
          entityId: targetUserId,
          details: {
            previousRole: existing?.role ?? null,
            nextRole: desiredRole,
            addAsPlayer: payload.addAsPlayer ?? null,
          },
        },
      });
    });

    return {
      updated: true,
      role: desiredRole,
    };
  }

  async removePlayer(
    serverSlug: string,
    actor: AuthenticatedUser,
    targetUserId: string,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    this.assertServerActive(
      access,
      'Archived servers cannot modify player roster.',
    );
    this.assertCanManageMembers(access);

    const server = await this.prisma.server.findUnique({
      where: { id: access.server.id },
      include: {
        organization: {
          include: {
            members: {
              where: {
                userId: targetUserId,
              },
              select: { role: true },
            },
          },
        },
      },
    });
    if (!server) {
      throw new NotFoundException('Server not found.');
    }

    if (server.ownerUserId === targetUserId) {
      throw new ForbiddenException(
        'Owner is always a player and cannot be removed.',
      );
    }

    const targetMemberRole = server.organization?.members[0]?.role;
    if (targetMemberRole === ServerMemberRole.admin && !access.isOwner) {
      throw new ForbiddenException(
        'Only owners can remove admins from player roster.',
      );
    }

    const result = await this.prisma.serverPlayer.deleteMany({
      where: {
        serverId: server.id,
        userId: targetUserId,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: server.id,
        actorUserId: actor.id,
        action: 'server_player_removed',
        entityType: 'user',
        entityId: targetUserId,
      },
    });

    return { removed: result.count > 0 };
  }

  async transferOwnership(
    serverSlug: string,
    actor: AuthenticatedUser,
    payload: TransferOwnershipDto,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    this.assertServerActive(
      access,
      'Archived servers cannot transfer ownership.',
    );
    if (!access.isOwner) {
      throw new ForbiddenException('Only owner can transfer ownership.');
    }

    if (payload.targetUserId === actor.id) {
      throw new BadRequestException('Target user is already the owner.');
    }

    const server = await this.prisma.server.findUnique({
      where: { id: access.server.id },
      include: {
        players: {
          where: {
            userId: payload.targetUserId,
          },
          select: { id: true },
        },
      },
    });
    if (!server) {
      throw new NotFoundException('Server not found.');
    }

    if (!server.organizationId) {
      throw new BadRequestException('Server organization is not configured.');
    }

    if (server.players.length === 0) {
      throw new BadRequestException(
        'Ownership transfer target must already be in player roster.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.server.update({
        where: { id: server.id },
        data: {
          ownerUserId: payload.targetUserId,
        },
      });

      await tx.member.upsert({
        where: {
          organizationId_userId: {
            organizationId: server.organizationId as string,
            userId: payload.targetUserId,
          },
        },
        create: {
          id: randomUUID(),
          organizationId: server.organizationId as string,
          userId: payload.targetUserId,
          role: ServerMemberRole.owner,
          createdAt: new Date(),
        },
        update: {
          role: ServerMemberRole.owner,
        },
      });

      await tx.member.upsert({
        where: {
          organizationId_userId: {
            organizationId: server.organizationId as string,
            userId: actor.id,
          },
        },
        create: {
          id: randomUUID(),
          organizationId: server.organizationId as string,
          userId: actor.id,
          role: ServerMemberRole.admin,
          createdAt: new Date(),
        },
        update: {
          role: ServerMemberRole.admin,
        },
      });

      await tx.auditEvent.create({
        data: {
          serverId: server.id,
          actorUserId: actor.id,
          action: 'server_ownership_transferred',
          entityType: 'server',
          entityId: server.id,
          details: {
            fromUserId: actor.id,
            toUserId: payload.targetUserId,
          },
        },
      });
    });

    return {
      transferred: true,
      newOwnerUserId: payload.targetUserId,
    };
  }

  async updateServerVisibility(
    serverSlug: string,
    actor: AuthenticatedUser,
    payload: UpdateServerVisibilityDto,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    this.assertServerActive(
      access,
      'Archived servers cannot change public/private state.',
    );
    if (!access.isOwner) {
      throw new ForbiddenException(
        'Only owner can change public/private state.',
      );
    }

    const settings = await this.system.getSettings();
    if (payload.isPublic && !settings.featurePublicServerJoinEnabled) {
      throw new ForbiddenException('Public server feature is disabled.');
    }

    const updated = await this.prisma.server.update({
      where: { id: access.server.id },
      data: { isPublic: payload.isPublic },
      select: {
        id: true,
        slug: true,
        name: true,
        isPublic: true,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: access.server.id,
        actorUserId: actor.id,
        action: payload.isPublic
          ? 'server_public_enabled'
          : 'server_public_disabled',
        entityType: 'server',
        entityId: access.server.id,
      },
    });

    return updated;
  }

  async updateArchiveStatus(
    serverSlug: string,
    actor: AuthenticatedUser,
    payload: UpdateServerArchiveDto,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    if (!access.isOwner) {
      throw new ForbiddenException('Only owner can archive or unarchive.');
    }

    const nextArchived = payload.isArchived === true;
    const updated = await this.prisma.server.update({
      where: { id: access.server.id },
      data: {
        isArchived: nextArchived,
        archivedAt: nextArchived ? new Date() : null,
      },
      select: {
        id: true,
        slug: true,
        name: true,
        isArchived: true,
        archivedAt: true,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        serverId: access.server.id,
        actorUserId: actor.id,
        action: nextArchived ? 'server_archived' : 'server_unarchived',
        entityType: 'server',
        entityId: access.server.id,
      },
    });

    return updated;
  }

  async retryDiscordAutoInvite(
    serverSlug: string,
    actor: AuthenticatedUser,
    targetUserId: string,
  ) {
    const access = await this.resolveServerAccess(serverSlug, actor.id);
    this.assertServerActive(
      access,
      'Archived servers cannot run Discord auto-invite retry.',
    );
    this.assertCanInvite(access);

    return this.discordInvites.tryAutoInvite({
      serverId: access.server.id,
      targetUserId,
      actorUserId: actor.id,
      trigger: 'manual_retry',
    });
  }

  async ensureWithinServerLimit(userId: string) {
    const [settings, isOwner] = await Promise.all([
      this.system.getSettings(),
      this.system.isSystemOwner(userId),
    ]);

    if (isOwner) {
      return;
    }

    const [ownedServerIds, adminMemberships] = await Promise.all([
      this.prisma.server.findMany({
        where: {
          ownerUserId: userId,
          isArchived: false,
        },
        select: { id: true },
      }),
      this.prisma.member.findMany({
        where: {
          userId,
          role: ServerMemberRole.admin,
          organization: {
            server: {
              isArchived: false,
            },
          },
        },
        select: {
          organization: {
            select: {
              server: {
                select: {
                  id: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const managedServerIds = new Set<string>();
    for (const entry of ownedServerIds) {
      managedServerIds.add(entry.id);
    }
    for (const entry of adminMemberships) {
      if (entry.organization?.server?.id) {
        managedServerIds.add(entry.organization.server.id);
      }
    }

    const limit = Math.max(
      1,
      settings.defaultServerLimit ?? DEFAULT_SERVER_LIMIT,
    );
    if (managedServerIds.size >= limit) {
      throw new ForbiddenException(
        `Server limit reached (${limit}). Upgrade role/plan or remove a server to continue.`,
      );
    }
  }

  private async resolveActiveServer(input: {
    userId: string;
    preferredServerId: string | null;
    activeOrganizationId: string | null;
  }) {
    if (input.preferredServerId) {
      const server = await this.prisma.server.findFirst({
        where: {
          id: input.preferredServerId,
          isArchived: false,
          OR: [
            { ownerUserId: input.userId },
            {
              organization: {
                members: {
                  some: { userId: input.userId },
                },
              },
            },
            {
              players: {
                some: { userId: input.userId },
              },
            },
          ],
        },
        select: {
          id: true,
          slug: true,
          name: true,
        },
      });

      if (server) {
        return server;
      }
    }

    if (input.activeOrganizationId) {
      const server = await this.prisma.server.findFirst({
        where: {
          organizationId: input.activeOrganizationId,
          isArchived: false,
        },
        select: {
          id: true,
          slug: true,
          name: true,
        },
      });

      if (server) {
        return server;
      }
    }

    const fallback = await this.prisma.server.findFirst({
      where: {
        isArchived: false,
        OR: [
          { ownerUserId: input.userId },
          {
            organization: {
              members: {
                some: { userId: input.userId },
              },
            },
          },
          {
            players: {
              some: { userId: input.userId },
            },
          },
        ],
      },
      select: {
        id: true,
        slug: true,
        name: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return fallback;
  }

  private async resolvePairingTargetServer(input: {
    userId: string;
    activeOrganizationId: string | null;
    requestedSlug: string | null;
  }): Promise<ServerAccessContext> {
    if (input.requestedSlug) {
      return this.resolveServerAccess(input.requestedSlug, input.userId);
    }

    const preference = await this.prisma.userPreference.findUnique({
      where: { userId: input.userId },
      select: { lastActiveServerId: true },
    });

    const active = await this.resolveActiveServer({
      userId: input.userId,
      preferredServerId: preference?.lastActiveServerId ?? null,
      activeOrganizationId: input.activeOrganizationId,
    });

    if (!active?.slug) {
      throw new BadRequestException(
        'No playable server access found for this account. Ask for a player invite first.',
      );
    }

    return this.resolveServerAccess(active.slug, input.userId);
  }

  private async resolveServerAccess(
    serverSlug: string,
    userId: string,
  ): Promise<ServerAccessContext> {
    const server = await this.prisma.server.findUnique({
      where: { slug: serverSlug },
      include: {
        organization: {
          select: {
            members: {
              where: { userId },
              select: {
                role: true,
              },
            },
          },
        },
        players: {
          where: { userId },
          select: { id: true },
        },
      },
    });

    if (!server) {
      throw new NotFoundException(`Server '${serverSlug}' not found.`);
    }

    const memberRole = this.resolveRoleForServer(server, userId);
    const isOwner = server.ownerUserId === userId;
    const isPlayer = isOwner || (server.players?.length ?? 0) > 0;
    const isSystemReadOnly =
      !memberRole && !isPlayer
        ? await this.hasSystemReadAllAccess(userId)
        : false;

    if (!memberRole && !isPlayer && !isSystemReadOnly) {
      throw new ForbiddenException('You do not have access to this server.');
    }

    return {
      server,
      memberRole,
      isOwner,
      isPlayer,
      isSystemReadOnly,
    };
  }

  private resolveRoleForServer(
    server: Server & {
      organization?: {
        members: Pick<Member, 'role'>[];
      } | null;
    },
    userId: string,
  ): ServerMemberRole | null {
    if (server.ownerUserId === userId) {
      return ServerMemberRole.owner;
    }

    const role = server.organization?.members?.[0]?.role;
    if (!role || !isBuiltInMemberRole(role)) {
      return null;
    }

    return role as ServerMemberRole;
  }

  private safeRole(role: string | null | undefined): ServerMemberRole | null {
    if (!role || !isBuiltInMemberRole(role)) {
      return null;
    }
    return role as ServerMemberRole;
  }

  private assertCanInvite(access: ServerAccessContext) {
    if (access.isSystemReadOnly) {
      throw new ForbiddenException(
        'System read-only access cannot manage invitations.',
      );
    }

    if (!access.memberRole) {
      throw new ForbiddenException('Player-only users cannot manage invites.');
    }

    if (
      access.memberRole !== ServerMemberRole.owner &&
      access.memberRole !== ServerMemberRole.admin
    ) {
      throw new ForbiddenException(
        'Only owner and admin can manage invitations.',
      );
    }
  }

  private assertCanManageMembers(access: ServerAccessContext) {
    if (access.isSystemReadOnly) {
      throw new ForbiddenException(
        'System read-only access cannot manage members.',
      );
    }

    if (!access.memberRole) {
      throw new ForbiddenException(
        'Player-only users cannot manage server members.',
      );
    }

    if (
      access.memberRole !== ServerMemberRole.owner &&
      access.memberRole !== ServerMemberRole.admin
    ) {
      throw new ForbiddenException('Only owner and admin can manage members.');
    }
  }

  private assertServerActive(access: ServerAccessContext, message: string) {
    if (access.server.isArchived) {
      throw new ForbiddenException(message);
    }
  }

  private async hasSystemReadAllAccess(userId: string): Promise<boolean> {
    const roles = await this.system.getSystemRoles(userId);
    return roles.length > 0;
  }

  private resolveInviteRole(
    payload: CreateServerInviteDto,
    access: ServerAccessContext,
  ): ServerMemberRole | null {
    if (payload.playerOnly) {
      return null;
    }

    const role = payload.role ?? ServerMemberRole.guest;
    if (!BUILT_IN_MEMBER_ROLES.includes(role)) {
      throw new BadRequestException('Invalid invite role.');
    }

    if (role === ServerMemberRole.owner) {
      throw new BadRequestException(
        'Owner role cannot be granted through invitation.',
      );
    }

    if (role === ServerMemberRole.admin && !access.isOwner) {
      throw new ForbiddenException('Only owner can invite admins.');
    }

    return role;
  }

  private resolveInvitePlayerFlag(
    payload: CreateServerInviteDto,
    role: ServerMemberRole | null,
  ): boolean {
    if (payload.playerOnly) {
      return true;
    }

    if (role === ServerMemberRole.admin) {
      return true;
    }

    return payload.addAsPlayer ?? false;
  }

  private async resolveInvitationToAccept(payload: AcceptServerInviteDto) {
    if (payload.token) {
      const byToken = await this.prisma.serverInvitation.findFirst({
        where: {
          tokenHash: this.hashInviteToken(payload.token),
        },
      });
      if (payload.invitationId && byToken?.id !== payload.invitationId) {
        return null;
      }
      return byToken;
    }

    if (payload.invitationId) {
      return this.prisma.serverInvitation.findUnique({
        where: { id: payload.invitationId },
      });
    }

    return null;
  }

  private async getInviteTtlHours(): Promise<number> {
    const settings = await this.prisma.systemSetting.findUnique({
      where: { id: 'global' },
      select: { inviteLinkTtlHours: true },
    });

    return Math.max(
      1,
      settings?.inviteLinkTtlHours ?? DEFAULT_INVITE_TTL_HOURS,
    );
  }

  private async allocateUniqueSlug(seed: string): Promise<string> {
    const baseSlug = normalizeServerSlug(seed);
    if (!baseSlug) {
      throw new BadRequestException(
        'Server slug/name must include letters or numbers.',
      );
    }

    for (let index = 0; index < 200; index += 1) {
      const candidate = index === 0 ? baseSlug : `${baseSlug}-${index + 1}`;
      const existing = await this.prisma.server.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }

    throw new BadRequestException('Unable to allocate a unique server slug.');
  }

  private hashInviteToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private normalizeApiBaseUrl(raw?: string): string | undefined {
    const value = raw?.trim();
    if (!value) {
      return undefined;
    }

    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new BadRequestException('apiBaseUrl must use http or https.');
      }
      parsed.pathname = '/';
      parsed.search = '';
      parsed.hash = '';
      return parsed.toString().replace(/\/$/, '');
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Invalid apiBaseUrl URL format.');
    }
  }
}
