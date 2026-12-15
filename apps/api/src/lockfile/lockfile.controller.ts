import { Controller, Get, Param, ParseIntPipe, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { BetterAuthSessionService } from '../auth/auth-session.service';
import { LockfileService } from './lockfile.service';

@ApiTags('lockfile')
@Throttle({ public_read: { limit: 120, ttl: 60000 } })
@Controller('/locks')
export class LockfileController {
  constructor(
    private readonly lockfileService: LockfileService,
    private readonly authSessions: BetterAuthSessionService,
  ) {}

  @Get(':profileId/:version')
  @ApiOkResponse({
    description: 'Returns profile.lock.json payload',
  })
  async getLock(
    @Param('profileId') profileId: string,
    @Param('version', ParseIntPipe) version: number,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await Promise.resolve(
      this.authSessions.getSession(request),
    ).catch(() => null);
    return this.lockfileService
      .getLock(profileId, version, session?.user?.id)
      .then((result) => {
        if (result.signature) {
          response.setHeader('x-mvl-signature', result.signature);
        }
        if (result.signatureAlgorithm) {
          response.setHeader(
            'x-mvl-signature-algorithm',
            result.signatureAlgorithm,
          );
        }
        if (result.signatureKeyId) {
          response.setHeader('x-mvl-signature-key-id', result.signatureKeyId);
        }
        if (result.signatureInput) {
          response.setHeader('x-mvl-signature-input', result.signatureInput);
        }
        if (result.signedAt) {
          response.setHeader('x-mvl-signed-at', result.signedAt);
        }

        return result.lock;
      });
  }
}
