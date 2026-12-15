import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service';
import { DISCORD_GUILDS_JOIN_SCOPE } from '../auth/discord-scopes';
import { DiscordAccessTokenService } from './discord-access-token.service';

function hasScope(stored: string | null, scope: string): boolean {
  // Better Auth stores comma-joined scopes; Discord itself uses spaces.
  return (stored ?? '').split(/[\s,]+/).includes(scope);
}

export type DiscordAutoInviteOutcome = {
  status: 'success' | 'skipped' | 'failed';
  reason?: string;
  code?: number;
};

@Injectable()
export class DiscordAutoInviteService {
  private readonly logger = new Logger(DiscordAutoInviteService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly discordTokens: DiscordAccessTokenService,
  ) {}

  async tryAutoInvite(input: {
    serverId: string;
    targetUserId: string;
    actorUserId?: string | null;
    trigger: 'invite_accept' | 'public_join' | 'manual_retry';
  }): Promise<DiscordAutoInviteOutcome> {
    const botToken = process.env.DISCORD_BOT_TOKEN?.trim() || '';

    const [server, system] = await Promise.all([
      this.prisma.server.findUnique({
        where: { id: input.serverId },
        select: {
          id: true,
          slug: true,
          discordGuildId: true,
          discordAutoInviteEnabled: true,
        },
      }),
      this.prisma.systemSetting.findUnique({
        where: { id: 'global' },
        select: { featureDiscordAutoInviteEnabled: true },
      }),
    ]);

    if (!server) {
      return { status: 'failed', reason: 'server_not_found' };
    }

    if (system?.featureDiscordAutoInviteEnabled === false) {
      await this.audit(input, 'skipped', { reason: 'feature_disabled' });
      return { status: 'skipped', reason: 'feature_disabled' };
    }

    if (!server.discordAutoInviteEnabled) {
      await this.audit(input, 'skipped', { reason: 'server_toggle_disabled' });
      return { status: 'skipped', reason: 'server_toggle_disabled' };
    }

    if (!server.discordGuildId) {
      await this.audit(input, 'skipped', { reason: 'missing_guild_id' });
      return { status: 'skipped', reason: 'missing_guild_id' };
    }

    if (!botToken) {
      await this.audit(input, 'failed', { reason: 'missing_bot_token' });
      return { status: 'failed', reason: 'missing_bot_token' };
    }

    const discordAccount = await this.prisma.account.findFirst({
      where: {
        userId: input.targetUserId,
        providerId: 'discord',
      },
      select: {
        accountId: true,
        scope: true,
      },
    });

    if (!discordAccount?.accountId) {
      await this.audit(input, 'skipped', { reason: 'discord_not_linked' });
      return { status: 'skipped', reason: 'discord_not_linked' };
    }

    // Accounts linked before guilds.join was requested must sign in with Discord again.
    if (!hasScope(discordAccount.scope, DISCORD_GUILDS_JOIN_SCOPE)) {
      await this.audit(input, 'skipped', {
        reason: 'missing_guilds_join_scope',
      });
      return { status: 'skipped', reason: 'missing_guilds_join_scope' };
    }

    const accessToken = await this.discordTokens.getAccessToken(
      input.targetUserId,
    );
    if (!accessToken) {
      await this.audit(input, 'skipped', {
        reason: 'discord_token_unavailable',
      });
      return { status: 'skipped', reason: 'discord_token_unavailable' };
    }

    try {
      const response = await fetch(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(server.discordGuildId)}/members/${encodeURIComponent(discordAccount.accountId)}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bot ${botToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ access_token: accessToken }),
        },
      );

      if (!response.ok) {
        const details = (await response.text()).slice(0, 1000);
        this.logger.warn(
          `Discord auto-invite failed (status=${response.status}) for server=${server.slug || server.id}: ${details}`,
        );
        await this.audit(input, 'failed', {
          reason: 'discord_api_error',
          status: response.status,
          details,
        });
        return {
          status: 'failed',
          reason: 'discord_api_error',
          code: response.status,
        };
      }

      await this.audit(input, 'success', { guildId: server.discordGuildId });
      return { status: 'success' };
    } catch (error) {
      const message = (error as Error).message || 'unknown_error';
      this.logger.warn(
        `Discord auto-invite request error for server=${server.slug || server.id}: ${message}`,
      );
      await this.audit(input, 'failed', {
        reason: 'request_error',
        details: message,
      });
      return { status: 'failed', reason: 'request_error' };
    }
  }

  private async audit(
    input: {
      serverId: string;
      targetUserId: string;
      actorUserId?: string | null;
      trigger: 'invite_accept' | 'public_join' | 'manual_retry';
    },
    outcome: 'success' | 'skipped' | 'failed',
    details: Record<string, unknown>,
  ) {
    await this.prisma.auditEvent.create({
      data: {
        serverId: input.serverId,
        actorUserId: input.actorUserId ?? input.targetUserId,
        action: 'discord_auto_invite',
        entityType: 'user',
        entityId: input.targetUserId,
        details: {
          trigger: input.trigger,
          outcome,
          ...details,
        },
      },
    });
  }
}
