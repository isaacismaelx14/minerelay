import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminExarotonModule } from './exaroton/admin-exaroton.module';
import { AdminLauncherPairingModule } from './launcher/admin-launcher-pairing.module';
import { AdminMediaModule } from './media/admin-media.module';
import { AdminModsModule } from './mods/admin-mods.module';
import { AdminOnboardingModule } from './onboarding/admin-onboarding.module';
import { AdminPublishModule } from './publish/admin-publish.module';
import { AdminSettingsModule } from './settings/admin-settings.module';

@Module({
  imports: [
    AdminSettingsModule,
    AdminExarotonModule,
    AdminLauncherPairingModule,
    AdminModsModule,
    AdminPublishModule,
    AdminMediaModule,
    AdminOnboardingModule,
  ],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
