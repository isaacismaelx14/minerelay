import { Injectable } from '@nestjs/common';
import { SaveDraftDto, UpdateSettingsDto } from '../admin.dto';
import { AdminServerScopeService } from '../common/admin-server-scope.service';
import { AdminAppSettingsStoreService } from './admin-app-settings-store.service';
import { AdminBootstrapAssemblerService } from './admin-bootstrap-assembler.service';
import { AdminDraftService } from './admin-draft.service';

@Injectable()
export class AdminSettingsContextService {
  constructor(
    private readonly serverScope: AdminServerScopeService,
    private readonly appSettingsStore: AdminAppSettingsStoreService,
    private readonly bootstrap: AdminBootstrapAssemblerService,
    private readonly draft: AdminDraftService,
  ) {}

  async getBootstrap(includeLoaders = false) {
    const serverId = await this.serverScope.resolveServerId();
    return this.bootstrap.getBootstrap(serverId, includeLoaders);
  }

  async updateSettings(input: UpdateSettingsDto) {
    const serverId = await this.serverScope.resolveServerId();
    return this.appSettingsStore.updateSettings(input, serverId);
  }

  async saveDraft(input: SaveDraftDto) {
    const serverId = await this.serverScope.resolveServerId();
    return this.draft.saveDraft(input, serverId);
  }

  discardDraft() {
    return this.draft.discardDraft();
  }
}
