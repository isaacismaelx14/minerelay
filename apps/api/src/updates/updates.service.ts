import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../db/prisma.service';
import { UpdatesResponse, UpdatesResponseSchema } from '@minerelay/shared';

@Injectable()
export class UpdatesService {
  constructor(private readonly prisma: PrismaService) {}

  async getUpdates(
    serverId: string,
    clientVersion?: number,
    userId?: string,
  ): Promise<UpdatesResponse> {
    await this.ensureServerSyncAccess(serverId, userId);

    const latest = await this.prisma.profileVersion.findFirst({
      where: { serverId },
      orderBy: { version: 'desc' },
      select: {
        version: true,
        summaryAdd: true,
        summaryRemove: true,
        summaryUpdate: true,
        summaryKeep: true,
      },
    });

    if (!latest) {
      throw new NotFoundException(
        `No profile version found for server '${serverId}'`,
      );
    }

    const hasUpdates = clientVersion == null || clientVersion < latest.version;

    return UpdatesResponseSchema.parse({
      hasUpdates,
      from: clientVersion ?? null,
      to: latest.version,
      summary: {
        add: latest.summaryAdd,
        remove: latest.summaryRemove,
        update: latest.summaryUpdate,
        keep: latest.summaryKeep,
      },
    });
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
        'Private server updates require authentication and membership.',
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
        'You do not have access to this private server updates feed.',
      );
    }
  }
}
