import { Global, Module } from '@nestjs/common';
import { BetterAuthSessionGuard } from './auth-session.guard';
import { BetterAuthSessionService } from './auth-session.service';

@Global()
@Module({
  providers: [BetterAuthSessionService, BetterAuthSessionGuard],
  exports: [BetterAuthSessionService, BetterAuthSessionGuard],
})
export class AuthModule {}
