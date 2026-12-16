import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

export const LAUNCHER_PUBLIC_KEY = 'launcherPublic';
export const LauncherPublic = () => SetMetadata(LAUNCHER_PUBLIC_KEY, true);

export type LauncherSessionContext = {
  sessionId: string;
  installationId: string;
  userId: string;
  serverId: string;
  tokenId: string;
};

export type LauncherAuthenticatedRequest = Request & {
  launcherSession?: LauncherSessionContext;
};

export const CurrentLauncherSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): LauncherSessionContext => {
    const request = context
      .switchToHttp()
      .getRequest<LauncherAuthenticatedRequest>();
    const launcherSession = request.launcherSession;
    if (!launcherSession) {
      throw new Error('Missing launcher session context on request.');
    }

    return launcherSession;
  },
);
