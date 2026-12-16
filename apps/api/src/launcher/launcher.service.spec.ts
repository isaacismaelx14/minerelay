import { NotFoundException, UnauthorizedException } from '@nestjs/common';

jest.mock('../admin/admin.service', () => ({
  AdminService: class AdminService {},
}));
jest.mock(
  '../launcher-security/application/launcher-security.use-cases',
  () => ({
    LauncherSecurityUseCases: class LauncherSecurityUseCases {},
  }),
);
jest.mock('../tenancy/tenancy.service', () => ({
  TenancyService: class TenancyService {},
}));
jest.mock('../profile/profile.service', () => ({
  ProfileService: class ProfileService {},
}));
jest.mock('../lockfile/lockfile.service', () => ({
  LockfileService: class LockfileService {},
}));

import { LauncherService } from './launcher.service';
import type { LauncherSessionContext } from './launcher-auth.decorator';

describe('LauncherService', () => {
  const session: LauncherSessionContext = {
    sessionId: 'launcher-session-1',
    installationId: 'installation-1',
    userId: 'user-1',
    serverId: 'server-1',
    tokenId: 'token-1',
  };

  const identity = {
    id: 'user-1',
    email: 'user@example.com',
    name: 'Player One',
    username: 'player_one',
    displayUsername: 'player_one',
    image: null,
  };

  const selectedServer = {
    id: 'server-1',
    slug: 'alpha',
    name: 'Alpha',
    address: 'alpha.example.com',
  };

  const adminServiceMock = {
    getLauncherPlayerServerStatus: jest.fn(),
    runLauncherPlayerServerAction: jest.fn(),
    openLauncherPlayerStatusStream: jest.fn(),
  };

  const securityMock = {
    createChallenge: jest.fn(),
    createSession: jest.fn(),
    enrollInstallation: jest.fn(),
    verifySignedRequest: jest.fn(),
    issuePairingClaim: jest.fn(),
    listPairingClaims: jest.fn(),
    revokePairingClaim: jest.fn(),
    resetTrust: jest.fn(),
    toNotFound: jest.fn(),
    switchSessionServer: jest.fn(),
    revokeSession: jest.fn(),
  };

  const tenancyMock = {
    getLauncherAccountIdentity: jest.fn(),
    resolvePlayableServerForLauncherById: jest.fn(),
    listPlayableServersForLauncher: jest.fn(),
    resolvePlayableServerForLauncherBySlug: jest.fn(),
  };

  const profileServiceMock = {
    getProfile: jest.fn(),
  };

  const lockfileServiceMock = {
    getAuthorizedServerLock: jest.fn(),
  };

  let service: LauncherService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new LauncherService(
      adminServiceMock as never,
      securityMock as never,
      tenancyMock as never,
      profileServiceMock as never,
      lockfileServiceMock as never,
    );
  });

  it('returns launcher account session with identity + selected server', async () => {
    tenancyMock.getLauncherAccountIdentity.mockResolvedValue(identity);
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(
      selectedServer,
    );

    const result = await service.getLauncherAccountSession(session);

    expect(result).toEqual({
      authenticated: true,
      installationId: session.installationId,
      tokenId: session.tokenId,
      user: identity,
      selectedServer,
    });
  });

  it('lists playable servers and marks selected server', async () => {
    tenancyMock.getLauncherAccountIdentity.mockResolvedValue(identity);
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(
      selectedServer,
    );
    tenancyMock.listPlayableServersForLauncher.mockResolvedValue([
      selectedServer,
      {
        id: 'server-2',
        slug: 'beta',
        name: 'Beta',
        address: 'beta.example.com',
      },
    ]);

    const result = await service.listLauncherAccountServers(session);

    expect(result).toEqual({
      selectedServerSlug: 'alpha',
      servers: [
        expect.objectContaining({ id: 'server-1', selected: true }),
        expect.objectContaining({ id: 'server-2', selected: false }),
      ],
    });
  });

  it('selectLauncherAccountServer rejects blank slug', async () => {
    await expect(
      service.selectLauncherAccountServer(session, { serverSlug: '   ' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(securityMock.switchSessionServer).not.toHaveBeenCalled();
  });

  it('selectLauncherAccountServer switches launcher session when server exists', async () => {
    const targetServer = {
      id: 'server-2',
      slug: 'beta',
      name: 'Beta',
      address: 'beta.example.com',
    };
    tenancyMock.resolvePlayableServerForLauncherBySlug.mockResolvedValue(
      targetServer,
    );

    const result = await service.selectLauncherAccountServer(session, {
      serverSlug: 'beta',
    });

    expect(securityMock.switchSessionServer).toHaveBeenCalledWith({
      sessionId: session.sessionId,
      installationId: session.installationId,
      userId: session.userId,
      serverId: 'server-2',
    });
    expect(result).toEqual({ selectedServer: targetServer });
  });

  it('selectLauncherAccountServer rejects unknown playable slug', async () => {
    tenancyMock.resolvePlayableServerForLauncherBySlug.mockResolvedValue(null);

    await expect(
      service.selectLauncherAccountServer(session, { serverSlug: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(securityMock.switchSessionServer).not.toHaveBeenCalled();
  });

  it('getActiveProfile resolves selected server from launcher session', async () => {
    tenancyMock.getLauncherAccountIdentity.mockResolvedValue(identity);
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(
      selectedServer,
    );
    profileServiceMock.getProfile.mockResolvedValue({
      profileId: 'alpha-profile',
      version: 4,
    });

    const result = await service.getActiveProfile(session, 'http://localhost');

    expect(profileServiceMock.getProfile).toHaveBeenCalledWith(
      'server-1',
      'http://localhost',
      'user-1',
    );
    expect(result).toEqual({ profileId: 'alpha-profile', version: 4 });
  });

  it('getActiveLock loads the lock once the playable server is resolved', async () => {
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(
      selectedServer,
    );
    lockfileServiceMock.getAuthorizedServerLock.mockResolvedValue({
      profileId: 'alpha-profile',
      version: 4,
    });

    const result = await service.getActiveLock(session, 4);

    expect(
      tenancyMock.resolvePlayableServerForLauncherById,
    ).toHaveBeenCalledWith('user-1', 'server-1');
    expect(lockfileServiceMock.getAuthorizedServerLock).toHaveBeenCalledWith(
      'server-1',
      4,
    );
    expect(tenancyMock.getLauncherAccountIdentity).not.toHaveBeenCalled();
    expect(result).toEqual({ profileId: 'alpha-profile', version: 4 });
  });

  it('getActiveLock fails closed when the selected server is not playable', async () => {
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(null);

    await expect(service.getActiveLock(session, 4)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(lockfileServiceMock.getAuthorizedServerLock).not.toHaveBeenCalled();
  });

  it('getActiveProfile skips the identity lookup', async () => {
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(
      selectedServer,
    );
    profileServiceMock.getProfile.mockResolvedValue({ version: 4 });

    await service.getActiveProfile(session);

    expect(tenancyMock.getLauncherAccountIdentity).not.toHaveBeenCalled();
  });

  it('logoutLauncherAccount revokes current launcher session token', async () => {
    const result = await service.logoutLauncherAccount(session);

    expect(securityMock.revokeSession).toHaveBeenCalledWith(
      'launcher-session-1',
    );
    expect(result).toEqual({ loggedOut: true });
  });

  it('fails closed when launcher session no longer maps to identity/server', async () => {
    tenancyMock.getLauncherAccountIdentity.mockResolvedValue(identity);
    tenancyMock.resolvePlayableServerForLauncherById.mockResolvedValue(null);

    await expect(
      service.getLauncherAccountSession(session),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
