import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../db/prisma.service';
import { SigningService } from '../security/signing.service';
import {
  FancyMenuSettingsSchema,
  ProfileMetadataResponse,
  ProfileMetadataResponseSchema,
} from '@minerelay/shared';

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly signing: SigningService,
  ) {}

  async getDefaultProfile(
    requestOrigin?: string,
    userId?: string,
  ): Promise<ProfileMetadataResponse> {
    const serverId = this.config.get<string>('SERVER_ID') ?? 'mvl';
    return this.getProfile(serverId, requestOrigin, userId);
  }

  async getProfile(
    serverId: string,
    requestOrigin?: string,
    userId?: string,
  ): Promise<ProfileMetadataResponse> {
    const [server, latest] = await Promise.all([
      this.prisma.server.findUnique({
        where: { id: serverId },
        select: {
          id: true,
          name: true,
          address: true,
          allowedMinecraftVersions: true,
          fancyMenuEnabled: true,
          fancyMenuSettings: true,
          isPublic: true,
          isArchived: true,
          ownerUserId: true,
        },
      }),
      this.prisma.profileVersion.findFirst({
        where: { serverId },
        orderBy: { version: 'desc' },
        select: {
          id: true,
          profileId: true,
          version: true,
          minecraftVersion: true,
          loader: true,
          loaderVersion: true,
          lockUrl: true,
          defaultServerName: true,
          defaultServerAddress: true,
          fancyMenuEnabled: true,
          fancyMenuSettings: true,
          createdAt: true,
        },
      }),
    ]);

    if (!server || !latest) {
      throw new NotFoundException(
        `No profile version found for server '${serverId}'`,
      );
    }

    await this.ensureServerSyncAccess(server, userId);

    const allowedMinecraftVersions = Array.from(
      new Set([...server.allowedMinecraftVersions, latest.minecraftVersion]),
    );
    const fancyMenu =
      this.extractFancyMenu(latest.fancyMenuSettings) ??
      this.extractFancyMenu(server.fancyMenuSettings) ??
      (await this.loadLockFancyMenu(latest.id)) ??
      undefined;
    const fancyMenuEnabled =
      latest.fancyMenuEnabled ||
      server.fancyMenuEnabled ||
      fancyMenu?.enabled === true;

    const unsignedPayload = {
      profileId: latest.profileId,
      version: latest.version,
      minecraftVersion: latest.minecraftVersion,
      loader: latest.loader,
      loaderVersion: latest.loaderVersion,
      lockUrl: this.resolveLockUrl({
        lockUrl: latest.lockUrl,
        profileId: latest.profileId,
        version: latest.version,
        requestOrigin,
      }),
      serverName: latest.defaultServerName || server.name,
      serverAddress: latest.defaultServerAddress || server.address,
      allowedMinecraftVersions,
      fancyMenuEnabled,
      fancyMenu,
    };

    const signature = this.signing.signProfileMetadata(
      unsignedPayload,
      latest.createdAt,
    );

    return ProfileMetadataResponseSchema.parse({
      ...unsignedPayload,
      signature: signature?.signature,
      signatureAlgorithm: signature?.signatureAlgorithm,
      signatureKeyId: signature?.signatureKeyId,
      signatureInput: signature?.signatureInput,
      signedAt: signature?.signedAt,
    });
  }

  // Lock JSON can be large, so it is only read when it is the FancyMenu fallback.
  private async loadLockFancyMenu(profileVersionId: number) {
    const row = await this.prisma.profileVersion.findUnique({
      where: { id: profileVersionId },
      select: { lockJson: true },
    });
    return this.extractFancyMenu(row?.lockJson);
  }

  private async ensureServerSyncAccess(
    access: {
      id: string;
      isPublic: boolean;
      isArchived: boolean;
      ownerUserId: string | null;
    },
    userId?: string,
  ): Promise<void> {
    if (access.isArchived) {
      throw new NotFoundException(`Server '${access.id}' is not available.`);
    }

    if (access.isPublic) {
      return;
    }

    if (!userId) {
      throw new ForbiddenException(
        'Private server profile access requires authentication and membership.',
      );
    }

    if (access.ownerUserId === userId) {
      return;
    }

    const membership = await this.prisma.server.findFirst({
      where: {
        id: access.id,
        OR: [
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
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You do not have access to this private server profile.',
      );
    }
  }

  private extractFancyMenu(value: unknown) {
    const parsed = FancyMenuSettingsSchema.safeParse(value);
    return parsed.success ? parsed.data : null;
  }

  private resolveLockUrl(input: {
    lockUrl: string;
    profileId: string;
    version: number;
    requestOrigin?: string;
  }): string {
    const publicBase = this.resolvePublicBaseUrl(input.requestOrigin);
    if (publicBase) {
      return `${publicBase}/v1/locks/${encodeURIComponent(input.profileId)}/${input.version}`;
    }

    return this.normalizeLockUrl(input.lockUrl);
  }

  private resolvePublicBaseUrl(requestOrigin?: string): string | null {
    const configured = this.normalizeBaseUrl(
      this.config.get<string>('PUBLIC_BASE_URL'),
    );
    if (configured) {
      return configured;
    }

    return this.normalizeBaseUrl(requestOrigin);
  }

  private normalizeBaseUrl(value?: string | null): string | null {
    const raw = value?.trim();
    if (!raw) {
      return null;
    }

    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return null;
      }

      parsed.pathname = '/';
      parsed.search = '';
      parsed.hash = '';

      if (parsed.protocol === 'http:' && !this.isLoopback(parsed.hostname)) {
        parsed.protocol = 'https:';
      }

      return parsed.toString().replace(/\/+$/, '');
    } catch {
      return null;
    }
  }

  private normalizeLockUrl(lockUrl: string): string {
    try {
      const parsed = new URL(lockUrl);
      if (parsed.protocol === 'http:' && !this.isLoopback(parsed.hostname)) {
        parsed.protocol = 'https:';
      }
      return parsed.toString();
    } catch {
      return lockUrl;
    }
  }

  private isLoopback(hostname: string): boolean {
    return (
      hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
    );
  }
}
