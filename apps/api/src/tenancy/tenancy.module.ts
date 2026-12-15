import { Module } from '@nestjs/common';
import {
  TenantScopedController,
  TenantServersController,
} from './tenancy.controller';
import { TenancyService } from './tenancy.service';
import { SystemAdminService } from './system-admin.service';
import { SystemAdminController } from './system-admin.controller';
import { DiscordAutoInviteService } from './discord-auto-invite.service';
import { LauncherSecurityModule } from '../launcher-security/launcher-security.module';

@Module({
  imports: [LauncherSecurityModule],
  controllers: [
    TenantServersController,
    TenantScopedController,
    SystemAdminController,
  ],
  providers: [TenancyService, SystemAdminService, DiscordAutoInviteService],
  exports: [TenancyService, SystemAdminService],
})
export class TenancyModule {}
