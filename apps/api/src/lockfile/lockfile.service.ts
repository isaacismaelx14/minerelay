import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../db/prisma.service';
import { SigningService } from '../security/signing.service';
import { ProfileLock, ProfileLockSchema } from '@minerelay/shared';

export interface SignedLockfileResponse {
  lock: ProfileLock;
  signature?: string;
  signatureAlgorithm?: 'ed25519';
  signatureKeyId?: string;
  signatureInput?: string;
  signedAt?: string;
}

@Injectable()
export class LockfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signing: SigningService,
  ) {}

  async getLock(
    profileId: string,
    version: number,
    userId?: string,
  ): Promise<SignedLockfileResponse> {
    const profileVersion = await this.prisma.profileVersion.findFirst({
      where: {
        profileId,
        version,
      },
      select: {
        id: true,
        lockJson: true,
        serverId: true,
      },
    });

    if (!profileVersion) {
      throw new NotFoundException(
        `No lockfile found for profile '${profileId}' version '${version}'`,
      );
    }

    await this.ensureServerSyncAccess(profileVersion.serverId, userId);

    const lock = ProfileLockSchema.parse(profileVersion.lockJson);
    const signature = this.signing.signLockPayload(lock);

    return {
      lock,
      signature: signature?.signature,
      signatureAlgorithm: signature?.signatureAlgorithm,
      signatureKeyId: signature?.signatureKeyId,
      signatureInput: signature?.signatureInput,
      signedAt: signature?.signedAt,
    };
  }

  async getServerLock(
    serverId: string,
    version: number,
    userId?: string,
  ): Promise<SignedLockfileResponse> {
    const profileVersion = await this.prisma.profileVersion.findFirst({
      where: {
        serverId,
        version,
      },
      select: {
        profileId: true,
      },
    });

    if (!profileVersion) {
      throw new NotFoundException(
        `No lockfile found for server '${serverId}' version '${version}'`,
      );
    }

    return this.getLock(profileVersion.profileId, version, userId);
  }

  private async ensureServerSyncAccess(
    serverId: string,
    userId?: string,
  ): Promise<void> {
    const access = await this.prisma.server.findUnique({
      where: { id: serverId },
      select: {
        id: true,
        isPublic: true,
        isArchived: true,
        ownerUserId: true,
      },
    });

    if (!access || access.isArchived) {
      throw new NotFoundException(`Server '${serverId}' is not available.`);
    }

    if (access.isPublic) {
      return;
    }

    if (!userId) {
      throw new ForbiddenException(
        'Private server lockfile access requires authentication and membership.',
      );
    }

    if (access.ownerUserId === userId) {
      return;
    }

    const membership = await this.prisma.server.findFirst({
      where: {
        id: serverId,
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
        'You do not have access to this private server lockfile.',
      );
    }
  }
}
