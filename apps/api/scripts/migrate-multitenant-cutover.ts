import { randomUUID } from 'node:crypto';
import { PrismaClient, ServerMemberRole, SystemRole } from '@prisma/client';
import { createPrismaClientOptions } from '../src/db/prisma-client-options';
import {
  DEFAULT_INVITE_TTL_HOURS,
  DEFAULT_SERVER_LIMIT,
  normalizeEmail,
} from '../src/tenancy/tenancy.constants';
import {
  allocateUniqueSlug,
  isServerBackfilled,
  pickBackfillOwnerId,
} from '../src/tenancy/multitenant-cutover';

const prisma = new PrismaClient(createPrismaClientOptions());

function parseCsvEnv(name: string): string[] {
  const raw = process.env[name]?.trim() || '';
  if (!raw) {
    return [];
  }

  return raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

async function ensureSystemSettings() {
  await prisma.systemSetting.upsert({
    where: { id: 'global' },
    create: {
      id: 'global',
      defaultServerLimit: DEFAULT_SERVER_LIMIT,
      featureDiscordAutoInviteEnabled: true,
      featurePublicServerJoinEnabled: false,
      inviteLinkTtlHours: DEFAULT_INVITE_TTL_HOURS,
    },
    update: {},
  });
}

async function migrateServers(systemOwnerIds: string[]) {
  const appDefaults = await prisma.appSetting.findUnique({
    where: { id: 'global' },
  });

  const servers = await prisma.server.findMany({
    orderBy: { createdAt: 'asc' },
    include: {
      organization: {
        include: {
          members: true,
        },
      },
      settings: true,
    },
  });

  const [serverSlugs, organizationSlugs, firstUser] = await Promise.all([
    prisma.server.findMany({
      where: { slug: { not: null } },
      select: { slug: true },
    }),
    prisma.organization.findMany({ select: { slug: true } }),
    prisma.user.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    }),
  ]);
  const takenSlugs = new Set<string>([
    ...serverSlugs.flatMap((row) => (row.slug ? [row.slug] : [])),
    ...organizationSlugs.map((row) => row.slug),
  ]);
  const ownerlessServerIds: string[] = [];

  for (const server of servers) {
    if (isServerBackfilled(server)) {
      continue;
    }

    const slug =
      server.slug ??
      allocateUniqueSlug(
        server.profileId || server.name,
        server.id,
        takenSlugs,
      );

    const ownerUserId = pickBackfillOwnerId({
      currentOwnerId: server.ownerUserId,
      systemOwnerIds,
      firstUserId: firstUser?.id ?? null,
    });
    if (!ownerUserId) {
      ownerlessServerIds.push(server.id);
    }

    await prisma.$transaction(async (tx) => {
      let organizationId = server.organizationId;

      if (!organizationId) {
        const organization = await tx.organization.create({
          data: {
            id: randomUUID(),
            name: server.name,
            slug,
            createdAt: new Date(),
          },
        });
        organizationId = organization.id;
      }

      await tx.server.update({
        where: { id: server.id },
        data: {
          slug,
          organizationId,
          ownerUserId,
        },
      });

      if (ownerUserId && organizationId) {
        await tx.member.upsert({
          where: {
            organizationId_userId: {
              organizationId,
              userId: ownerUserId,
            },
          },
          create: {
            id: randomUUID(),
            organizationId,
            userId: ownerUserId,
            role: ServerMemberRole.owner,
            createdAt: new Date(),
          },
          update: {
            role: ServerMemberRole.owner,
          },
        });

        await tx.serverPlayer.upsert({
          where: {
            serverId_userId: {
              serverId: server.id,
              userId: ownerUserId,
            },
          },
          create: {
            id: randomUUID(),
            serverId: server.id,
            userId: ownerUserId,
            source: 'owner-backfill',
          },
          update: {},
        });
      }

      if (!server.settings) {
        await tx.serverSetting.create({
          data: {
            serverId: server.id,
            supportedMinecraftVersions:
              appDefaults?.supportedMinecraftVersions ||
              server.allowedMinecraftVersions,
            supportedPlatforms: appDefaults?.supportedPlatforms || ['fabric'],
            releaseMajor: appDefaults?.releaseMajor ?? 1,
            releaseMinor: appDefaults?.releaseMinor ?? 0,
            releasePatch: appDefaults?.releasePatch ?? 0,
          },
        });
      }

      await tx.auditEvent.create({
        data: {
          serverId: server.id,
          actorUserId: ownerUserId,
          action: 'migration_multitenant_backfill',
          entityType: 'server',
          entityId: server.id,
          details: {
            slug,
            ownerUserId,
            organizationId,
          },
        },
      });
    });
  }

  if (ownerlessServerIds.length > 0) {
    console.warn(
      `[migration] ${ownerlessServerIds.length} server(s) have no owner yet: ${ownerlessServerIds.join(', ')}. ` +
        'Sign up a BOOTSTRAP_SYSTEM_OWNER_EMAILS account and re-run this script.',
    );
  }
}

async function bootstrapSystemOwnersAndAllowlist(): Promise<string[]> {
  const ownerEmails = parseCsvEnv('BOOTSTRAP_SYSTEM_OWNER_EMAILS').map(
    normalizeEmail,
  );
  const allowlistEmails = parseCsvEnv('ALLOWLIST_EMAILS').map(normalizeEmail);
  const systemOwnerIds: string[] = [];

  for (const email of ownerEmails) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (!user) {
      continue;
    }

    await prisma.userSystemRole.upsert({
      where: {
        userId_role: {
          userId: user.id,
          role: SystemRole.system_owner,
        },
      },
      create: {
        userId: user.id,
        role: SystemRole.system_owner,
      },
      update: {},
    });
    systemOwnerIds.push(user.id);
  }

  for (const email of allowlistEmails) {
    if (!email) {
      continue;
    }

    await prisma.allowlistEntry.upsert({
      where: { emailNormalized: email },
      create: { emailNormalized: email },
      update: {
        revokedAt: null,
      },
    });
  }

  return systemOwnerIds;
}

async function main() {
  console.info('[migration] starting multitenant cutover backfill');

  await ensureSystemSettings();
  // Owners are bootstrapped first so they, not the oldest account, own legacy servers.
  const systemOwnerIds = await bootstrapSystemOwnersAndAllowlist();
  await migrateServers(systemOwnerIds);

  console.info('[migration] completed multitenant cutover backfill');
}

void main()
  .catch((error) => {
    console.error('[migration] failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
