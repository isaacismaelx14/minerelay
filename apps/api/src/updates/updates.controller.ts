import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { BetterAuthSessionService } from '../auth/auth-session.service';
import { UpdatesResponseDto } from './updates.dto';
import { UpdatesService } from './updates.service';

@ApiTags('updates')
@Throttle({ public_read: { limit: 120, ttl: 60000 } })
@Controller('/servers/:serverId/updates')
export class UpdatesController {
  constructor(
    private readonly updatesService: UpdatesService,
    private readonly authSessions: BetterAuthSessionService,
  ) {}

  @Get()
  @ApiQuery({ name: 'clientVersion', required: false, type: Number })
  @ApiOkResponse({ type: UpdatesResponseDto })
  async getUpdates(
    @Param('serverId') serverId: string,
    @Req() request: Request,
    @Query('clientVersion', new ParseIntPipe({ optional: true }))
    clientVersion?: number,
  ) {
    const session = await Promise.resolve(
      this.authSessions.getSession(request),
    ).catch(() => null);
    return this.updatesService.getUpdates(
      serverId,
      clientVersion,
      session?.user?.id,
    );
  }
}
