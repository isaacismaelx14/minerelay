import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AdminService } from '../admin/admin.service';
import { LauncherSecurityUseCases } from '../launcher-security/application/launcher-security.use-cases';
import {
  LockfileService,
  type SignedLockfileResponse,
} from '../lockfile/lockfile.service';
import { ProfileService } from '../profile/profile.service';
import { TenancyService } from '../tenancy/tenancy.service';
import type { LauncherSessionContext } from './launcher-auth.decorator';

@Injectable()
export class LauncherService {
  constructor(
    private readonly adminService: AdminService,
    private readonly security: LauncherSecurityUseCases,
    private readonly tenancy: TenancyService,
    private readonly profileService: ProfileService,
    private readonly lockfileService: LockfileService,
  ) {}

  createChallenge() {
    return this.security.createChallenge();
  }

  createSession(
    input: {
      challengeId: string;
      clientPublicKey: string;
      signature: string;
      installationId: string;
    },
    userAgent: string,
  ) {
    return this.security.createSession(input, userAgent);
  }

  enrollInstallation(input: {
    challengeId: string;
    clientPublicKey: string;
    signature: string;
    installationId: string;
    pairingToken?: string;
    pairingCode?: string;
    deviceFingerprint: string;
    appVersion?: string;
    platform?: string;
    installCode?: string;
  }) {
    return this.security.enrollInstallation(input);
  }

  verifySignedRequest(input: {
    bearerToken: string;
    method: string;
    pathWithQuery: string;
    body: unknown;
    rawBody?: string;
    timestampMs: number;
    nonce: string;
    signatureBase64: string;
    userAgent: string;
  }): Promise<LauncherSessionContext> {
    return this.security.verifySignedRequest(input);
  }

  issuePairingClaim(input: { issuedBy?: string; apiBaseUrl?: string }) {
    return this.security.issuePairingClaim(input);
  }

  listPairingClaims(limit?: number) {
    return this.security.listPairingClaims(limit);
  }

  revokePairingClaim(claimId: string) {
    return this.security.revokePairingClaim(claimId);
  }

  resetTrust() {
    return this.security.resetTrust();
  }

  toNotFound() {
    this.security.toNotFound();
  }

  async getLauncherAccountSession(session: LauncherSessionContext) {
    const context = await this.resolveLauncherAccountContext(session);
    return {
      authenticated: true,
      installationId: session.installationId,
      tokenId: session.tokenId,
      user: context.identity,
      selectedServer: context.selectedServer,
    };
  }

  async listLauncherAccountServers(session: LauncherSessionContext) {
    const context = await this.resolveLauncherAccountContext(session);

    const servers = await this.tenancy.listPlayableServersForLauncher(
      session.userId,
    );
    return {
      selectedServerSlug: context.selectedServer.slug,
      servers: servers.map((entry) => ({
        ...entry,
        selected: entry.id === context.selectedServer.id,
      })),
    };
  }

  async selectLauncherAccountServer(
    session: LauncherSessionContext,
    payload: { serverSlug: string },
  ) {
    const serverSlug = payload.serverSlug.trim();
    if (!serverSlug) {
      throw new NotFoundException('Server not found.');
    }

    const target = await this.tenancy.resolvePlayableServerForLauncherBySlug(
      session.userId,
      serverSlug,
    );

    if (!target) {
      throw new NotFoundException('Server not found.');
    }

    await this.security.switchSessionServer({
      sessionId: session.sessionId,
      installationId: session.installationId,
      userId: session.userId,
      serverId: target.id,
    });

    return {
      selectedServer: target,
    };
  }

  async logoutLauncherAccount(session: LauncherSessionContext) {
    await this.security.revokeSession(session.sessionId);
    return {
      loggedOut: true,
    };
  }

  async getActiveProfile(
    session: LauncherSessionContext,
    requestOrigin?: string,
  ) {
    const selectedServer = await this.resolveSelectedServer(session);
    return this.profileService.getProfile(
      selectedServer.id,
      requestOrigin,
      session.userId,
    );
  }

  async getActiveLock(
    session: LauncherSessionContext,
    version: number,
  ): Promise<SignedLockfileResponse> {
    const selectedServer = await this.resolveSelectedServer(session);
    // The playable-server lookup already enforces owner/player access.
    return this.lockfileService.getAuthorizedServerLock(
      selectedServer.id,
      version,
    );
  }

  getPlayerServerStatus(): Promise<{
    selectedServer: {
      id: string;
      name: string;
      address: string;
      motd: string;
      status: number;
      statusLabel: string;
      players: { max: number; count: number };
      software: { id: string; name: string; version: string } | null;
      shared: boolean;
    };
    permissions: {
      canViewStatus: boolean;
      canViewOnlinePlayers: boolean;
      canStartServer: boolean;
      canStopServer: boolean;
      canRestartServer: boolean;
    };
  }> {
    const admin = this.adminService as unknown as {
      getLauncherPlayerServerStatus: () => Promise<{
        selectedServer: {
          id: string;
          name: string;
          address: string;
          motd: string;
          status: number;
          statusLabel: string;
          players: { max: number; count: number };
          software: { id: string; name: string; version: string } | null;
          shared: boolean;
        };
        permissions: {
          canViewStatus: boolean;
          canViewOnlinePlayers: boolean;
          canStartServer: boolean;
          canStopServer: boolean;
          canRestartServer: boolean;
        };
      }>;
    };
    return admin.getLauncherPlayerServerStatus();
  }

  performPlayerServerAction(action: 'start' | 'stop' | 'restart'): Promise<{
    selectedServer: {
      id: string;
      name: string;
      address: string;
      motd: string;
      status: number;
      statusLabel: string;
      players: { max: number; count: number };
      software: { id: string; name: string; version: string } | null;
      shared: boolean;
    };
    permissions: {
      canViewStatus: boolean;
      canViewOnlinePlayers: boolean;
      canStartServer: boolean;
      canStopServer: boolean;
      canRestartServer: boolean;
    };
  }> {
    const admin = this.adminService as unknown as {
      runLauncherPlayerServerAction: (
        nextAction: 'start' | 'stop' | 'restart',
      ) => Promise<{
        selectedServer: {
          id: string;
          name: string;
          address: string;
          motd: string;
          status: number;
          statusLabel: string;
          players: { max: number; count: number };
          software: { id: string; name: string; version: string } | null;
          shared: boolean;
        };
        permissions: {
          canViewStatus: boolean;
          canViewOnlinePlayers: boolean;
          canStartServer: boolean;
          canStopServer: boolean;
          canRestartServer: boolean;
        };
      }>;
    };
    return admin.runLauncherPlayerServerAction(action);
  }

  openPlayerServerStatusStream(handlers: {
    onStatus: (server: {
      id: string;
      name: string;
      address: string;
      motd: string;
      status: number;
      statusLabel: string;
      players: { max: number; count: number };
      software: { id: string; name: string; version: string } | null;
      shared: boolean;
    }) => void;
    onError: (message: string) => void;
  }): Promise<() => void> {
    const admin = this.adminService as unknown as {
      openLauncherPlayerStatusStream: (input: {
        onStatus: (server: {
          id: string;
          name: string;
          address: string;
          motd: string;
          status: number;
          statusLabel: string;
          players: { max: number; count: number };
          software: { id: string; name: string; version: string } | null;
          shared: boolean;
        }) => void;
        onError: (message: string) => void;
      }) => Promise<() => void>;
    };
    return admin.openLauncherPlayerStatusStream(handlers);
  }

  private async resolveLauncherAccountContext(session: LauncherSessionContext) {
    const [identity, selectedServer] = await Promise.all([
      this.tenancy.getLauncherAccountIdentity(session.userId),
      this.tenancy.resolvePlayableServerForLauncherById(
        session.userId,
        session.serverId,
      ),
    ]);

    if (!identity || !selectedServer) {
      throw new UnauthorizedException(
        'Launcher session is no longer linked to an active playable server.',
      );
    }

    return {
      identity,
      selectedServer,
    };
  }

  private async resolveSelectedServer(session: LauncherSessionContext) {
    const selectedServer =
      await this.tenancy.resolvePlayableServerForLauncherById(
        session.userId,
        session.serverId,
      );

    if (!selectedServer) {
      throw new UnauthorizedException(
        'Launcher session is no longer linked to an active playable server.',
      );
    }

    return selectedServer;
  }
}
