import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../db/prisma.service';
import { getApiRequestScope } from '../../request-context/request-context';

@Injectable()
export class AdminServerScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  getScopedServerSlug(): string | null {
    return getApiRequestScope()?.serverSlug ?? null;
  }

  async resolveServerId(options?: {
    fallbackServerId?: string;
  }): Promise<string> {
    const fallbackServerId = (
      options?.fallbackServerId ??
      this.config.get<string>('SERVER_ID') ??
      'mvl'
    ).trim();
    const scopedSlug = this.getScopedServerSlug();

    if (!scopedSlug) {
      return fallbackServerId || 'mvl';
    }

    const server = await this.prisma.server.findUnique({
      where: { slug: scopedSlug },
      select: { id: true },
    });
    if (!server) {
      throw new NotFoundException(`Server '${scopedSlug}' not found.`);
    }

    return server.id;
  }
}
