import { DiscordAutoInviteService } from './discord-auto-invite.service';

const input = {
  serverId: 'server-1',
  targetUserId: 'user-1',
  trigger: 'invite_accept' as const,
};

function createService(account: { scope: string | null } | null) {
  const prisma = {
    server: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'server-1',
        slug: 'alpha',
        discordGuildId: 'guild-1',
        discordAutoInviteEnabled: true,
      }),
    },
    systemSetting: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ featureDiscordAutoInviteEnabled: true }),
    },
    account: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          account ? { accountId: 'discord-user-1', ...account } : null,
        ),
    },
    auditEvent: { create: jest.fn().mockResolvedValue({}) },
  };
  const tokens = { getAccessToken: jest.fn() };
  const service = new DiscordAutoInviteService(
    prisma as never,
    tokens as never,
  );
  return { service, prisma, tokens };
}

describe('DiscordAutoInviteService', () => {
  const originalBotToken = process.env.DISCORD_BOT_TOKEN;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env.DISCORD_BOT_TOKEN = 'bot-token';
    fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(null, { status: 201 }));
  });

  afterEach(() => {
    process.env.DISCORD_BOT_TOKEN = originalBotToken;
    fetchSpy.mockRestore();
  });

  it('skips accounts linked without the guilds.join scope', async () => {
    const { service, tokens } = createService({ scope: 'identify,email' });

    await expect(service.tryAutoInvite(input)).resolves.toEqual({
      status: 'skipped',
      reason: 'missing_guilds_join_scope',
    });
    expect(tokens.getAccessToken).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('skips when the access token cannot be refreshed', async () => {
    const { service, tokens } = createService({
      scope: 'identify,email,guilds.join',
    });
    tokens.getAccessToken.mockResolvedValue(null);

    await expect(service.tryAutoInvite(input)).resolves.toEqual({
      status: 'skipped',
      reason: 'discord_token_unavailable',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('adds the member using a freshly resolved access token', async () => {
    const { service, tokens } = createService({
      scope: 'identify email guilds.join',
    });
    tokens.getAccessToken.mockResolvedValue('fresh-token');

    await expect(service.tryAutoInvite(input)).resolves.toEqual({
      status: 'success',
    });

    expect(tokens.getAccessToken).toHaveBeenCalledWith('user-1');
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://discord.com/api/v10/guilds/guild-1/members/discord-user-1',
    );
    expect(JSON.parse(init.body as string)).toEqual({
      access_token: 'fresh-token',
    });
  });

  it('treats "already a member" (204) as success', async () => {
    const { service, tokens } = createService({ scope: 'guilds.join' });
    tokens.getAccessToken.mockResolvedValue('fresh-token');
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(service.tryAutoInvite(input)).resolves.toEqual({
      status: 'success',
    });
  });

  it('skips users without a linked Discord account', async () => {
    const { service } = createService(null);

    await expect(service.tryAutoInvite(input)).resolves.toEqual({
      status: 'skipped',
      reason: 'discord_not_linked',
    });
  });
});
