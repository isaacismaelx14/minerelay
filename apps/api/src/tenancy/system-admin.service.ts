import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma, SystemRole } from '@prisma/client';
import { PrismaService } from '../db/prisma.service';
import {
  DEFAULT_INVITE_TTL_HOURS,
  DEFAULT_SERVER_LIMIT,
  normalizeEmail,
} from './tenancy.constants';
import {
  CreateAllowlistEntryDto,
  UpdateSystemSettingsDto,
  UpdateUserSystemRoleDto,
} from './tenancy.dto';

const GLOBAL_SYSTEM_SETTING_ID = 'global';

@Injectable()
export class SystemAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getSystemRoles(userId: string): Promise<SystemRole[]> {
    const roles = await this.prisma.userSystemRole.findMany({
      where: { userId },
      select: { role: true },
    });
    return roles.map((entry) => entry.role);
  }

  async isSystemOwner(userId: string): Promise<boolean> {
    const ownerRole = await this.prisma.userSystemRole.findFirst({
      where: { userId, role: SystemRole.system_owner },
      select: { id: true },
    });
    return Boolean(ownerRole);
  }

  async ensureSystemReader(userId: string): Promise<void> {
    const roles = await this.getSystemRoles(userId);
    if (
      !roles.includes(SystemRole.system_owner) &&
      !roles.includes(SystemRole.support_readonly)
    ) {
      throw new ForbiddenException('System access requires a system role.');
    }
  }

  async ensureSystemOwner(userId: string): Promise<void> {
    if (!(await this.isSystemOwner(userId))) {
      throw new ForbiddenException(
        'Only system owners can modify system settings.',
      );
    }
  }

  async getSettings() {
    const settings = await this.prisma.systemSetting.upsert({
      where: { id: GLOBAL_SYSTEM_SETTING_ID },
      create: {
        id: GLOBAL_SYSTEM_SETTING_ID,
        defaultServerLimit: DEFAULT_SERVER_LIMIT,
        featureDiscordAutoInviteEnabled: true,
        featurePublicServerJoinEnabled: false,
        inviteLinkTtlHours: DEFAULT_INVITE_TTL_HOURS,
      },
      update: {},
    });

    return settings;
  }

  async updateSettings(userId: string, payload: UpdateSystemSettingsDto) {
    await this.ensureSystemOwner(userId);

    return this.prisma.systemSetting.upsert({
      where: { id: GLOBAL_SYSTEM_SETTING_ID },
      create: {
        id: GLOBAL_SYSTEM_SETTING_ID,
        defaultServerLimit: payload.defaultServerLimit ?? DEFAULT_SERVER_LIMIT,
        featureDiscordAutoInviteEnabled:
          payload.featureDiscordAutoInviteEnabled ?? true,
        featurePublicServerJoinEnabled:
          payload.featurePublicServerJoinEnabled ?? false,
        inviteLinkTtlHours:
          payload.inviteLinkTtlHours ?? DEFAULT_INVITE_TTL_HOURS,
      },
      update: {
        ...(payload.defaultServerLimit === undefined
          ? {}
          : { defaultServerLimit: payload.defaultServerLimit }),
        ...(payload.featureDiscordAutoInviteEnabled === undefined
          ? {}
          : {
              featureDiscordAutoInviteEnabled:
                payload.featureDiscordAutoInviteEnabled,
            }),
        ...(payload.featurePublicServerJoinEnabled === undefined
          ? {}
          : {
              featurePublicServerJoinEnabled:
                payload.featurePublicServerJoinEnabled,
            }),
        ...(payload.inviteLinkTtlHours === undefined
          ? {}
          : { inviteLinkTtlHours: payload.inviteLinkTtlHours }),
      },
    });
  }

  async listAllowlist(userId: string) {
    await this.ensureSystemReader(userId);

    return this.prisma.allowlistEntry.findMany({
      where: { revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAllowlistEntry(userId: string, payload: CreateAllowlistEntryDto) {
    await this.ensureSystemOwner(userId);

    const normalizedEmail = payload.email
      ? normalizeEmail(payload.email)
      : null;
    const discordUserId = payload.discordUserId?.trim() || null;

    if (!normalizedEmail && !discordUserId) {
      throw new BadRequestException(
        'Allowlist entry must include email or Discord user id.',
      );
    }

    try {
      return await this.prisma.allowlistEntry.create({
        data: {
          emailNormalized: normalizedEmail,
          discordUserId,
          createdByUserId: userId,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException('Allowlist entry already exists.');
      }
      throw error;
    }
  }

  async revokeAllowlistEntry(userId: string, entryId: string) {
    await this.ensureSystemOwner(userId);

    const result = await this.prisma.allowlistEntry.updateMany({
      where: {
        id: entryId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return { revoked: result.count > 0 };
  }

  async assignSystemRole(userId: string, payload: UpdateUserSystemRoleDto) {
    await this.ensureSystemOwner(userId);

    return this.prisma.userSystemRole.upsert({
      where: {
        userId_role: {
          userId: payload.userId,
          role: payload.role,
        },
      },
      create: {
        userId: payload.userId,
        role: payload.role,
        createdByUserId: userId,
      },
      update: {
        createdByUserId: userId,
      },
    });
  }

  async revokeSystemRole(userId: string, payload: UpdateUserSystemRoleDto) {
    await this.ensureSystemOwner(userId);

    if (payload.role === SystemRole.system_owner) {
      const [ownerCount, targetOwnerRole] = await Promise.all([
        this.prisma.userSystemRole.count({
          where: { role: SystemRole.system_owner },
        }),
        this.prisma.userSystemRole.findFirst({
          where: {
            userId: payload.userId,
            role: SystemRole.system_owner,
          },
          select: { id: true },
        }),
      ]);

      if (ownerCount <= 1 && targetOwnerRole) {
        throw new BadRequestException(
          'Cannot revoke the last system owner role.',
        );
      }
    }

    const result = await this.prisma.userSystemRole.deleteMany({
      where: {
        userId: payload.userId,
        role: payload.role,
      },
    });

    return { revoked: result.count > 0 };
  }

  async listSystemRoles(userId: string) {
    await this.ensureSystemReader(userId);

    return this.prisma.userSystemRole.findMany({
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
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async searchUsers(userId: string, query?: string) {
    await this.ensureSystemReader(userId);

    const normalizedQuery = query?.trim() || '';
    const where: Prisma.UserWhereInput =
      normalizedQuery.length === 0
        ? {}
        : {
            OR: [
              { email: { contains: normalizedQuery, mode: 'insensitive' } },
              { name: { contains: normalizedQuery, mode: 'insensitive' } },
              { username: { contains: normalizedQuery, mode: 'insensitive' } },
              {
                displayUsername: {
                  contains: normalizedQuery,
                  mode: 'insensitive',
                },
              },
            ],
          };

    return this.prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        displayUsername: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }
}
