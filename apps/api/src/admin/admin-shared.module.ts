import { Module } from '@nestjs/common';
import { ArtifactsModule } from '../artifacts/artifacts.module';
import { LauncherSecurityModule } from '../launcher-security/launcher-security.module';
import { AdminSessionGuard } from './admin.guard';
import { BundleSandboxClient } from './bundle-sandbox.client';
import { AdminCommonModule } from './common/admin-common.module';
import { CoreModPolicyService } from './core-mod-policy.service';
import { FancyPreviewAssemblerService } from './fancy-preview-assembler.service';
import { ExarotonApiClient } from './exaroton/exaroton-api.client';

@Module({
  imports: [ArtifactsModule, LauncherSecurityModule, AdminCommonModule],
  providers: [
    AdminSessionGuard,
    BundleSandboxClient,
    ExarotonApiClient,
    CoreModPolicyService,
    FancyPreviewAssemblerService,
  ],
  exports: [
    AdminCommonModule,
    AdminSessionGuard,
    BundleSandboxClient,
    ExarotonApiClient,
    CoreModPolicyService,
    FancyPreviewAssemblerService,
  ],
})
export class AdminSharedModule {}
