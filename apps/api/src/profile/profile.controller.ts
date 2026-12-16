import { Controller, Get, Param, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { BetterAuthSessionService } from '../auth/auth-session.service';
import { ProfileResponseDto } from './profile.dto';
import { ProfileService } from './profile.service';

@ApiTags('profile')
@Throttle({ public_read: { limit: 120, ttl: 60000 } })
@Controller()
export class ProfileController {
  constructor(
    private readonly profileService: ProfileService,
    private readonly authSessions: BetterAuthSessionService,
  ) {}

  @Get('/profile')
  @ApiOkResponse({ type: ProfileResponseDto })
  async getDefaultProfile(@Req() request: Request) {
    const session = await Promise.resolve(
      this.authSessions.getSession(request),
    ).catch(() => null);
    return this.profileService.getDefaultProfile(
      this.resolveRequestOrigin(request),
      session?.user?.id,
    );
  }

  @Get('/servers/:serverId/profile')
  @ApiOkResponse({ type: ProfileResponseDto })
  async getProfile(
    @Param('serverId') serverId: string,
    @Req() request: Request,
  ) {
    const session = await Promise.resolve(
      this.authSessions.getSession(request),
    ).catch(() => null);
    return this.profileService.getProfile(
      serverId,
      this.resolveRequestOrigin(request),
      session?.user?.id,
    );
  }

  private resolveRequestOrigin(request: Request): string {
    const host = request.get('host') ?? 'localhost:3000';
    const forwardedProto = request
      .get('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim()
      ?.toLowerCase();
    const protocol =
      forwardedProto === 'https' || forwardedProto === 'http'
        ? forwardedProto
        : request.protocol;
    return `${protocol}://${host}`;
  }
}
