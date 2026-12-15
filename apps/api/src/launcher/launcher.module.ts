import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { LauncherSecurityModule } from '../launcher-security/launcher-security.module';
import { LockfileModule } from '../lockfile/lockfile.module';
import { ProfileModule } from '../profile/profile.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { LauncherController } from './launcher.controller';
import { LauncherAuthGuard } from './launcher-auth.guard';
import { LauncherService } from './launcher.service';

@Module({
  imports: [
    AdminModule,
    LauncherSecurityModule,
    TenancyModule,
    ProfileModule,
    LockfileModule,
  ],
  controllers: [LauncherController],
  providers: [LauncherService, LauncherAuthGuard],
  exports: [LauncherService],
})
export class LauncherModule {}
