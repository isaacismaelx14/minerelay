import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminServerScopeService } from '../common/admin-server-scope.service';

@Injectable()
export class AdminArtifactKeyService {
  constructor(
    private readonly config: ConfigService,
    private readonly serverScope: AdminServerScopeService,
  ) {}

  async buildServerAssetKey(
    kind: 'media' | 'bundles',
    fileName: string,
  ): Promise<string> {
    const rootPrefix = this.getAssetsRootPrefix();
    const serverId = await this.serverScope.resolveServerId();
    const serverFolder = serverId.replace(/[^a-zA-Z0-9._-]+/g, '-');
    const safeServerFolder = serverFolder || 'mvl';
    const safeFileName = fileName.replace(/[\\/]+/g, '-');
    return `${rootPrefix}/${safeServerFolder}/${kind}/${safeFileName}`;
  }

  private getAssetsRootPrefix(): string {
    const configured = this.config.get<string>('ASSETS_KEY_PREFIX')?.trim();
    const defaultPrefix =
      (this.config.get<string>('NODE_ENV')?.trim().toLowerCase() ||
        'development') === 'production'
        ? 'assets'
        : 'dev/assets';

    const rawPrefix = configured || defaultPrefix;
    const normalizedPrefix = rawPrefix
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/\/+$/, '');

    if (!normalizedPrefix) {
      return defaultPrefix;
    }

    const segments = normalizedPrefix.split('/');
    if (segments.some((segment) => segment === '.' || segment === '..')) {
      return defaultPrefix;
    }

    return normalizedPrefix;
  }
}
