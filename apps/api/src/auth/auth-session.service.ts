import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';
import type { Request } from 'express';

export interface BetterAuthSession {
  session: {
    id: string;
    userId: string;
    activeOrganizationId?: string | null;
    [key: string]: unknown;
  };
  user: {
    id: string;
    email: string;
    name: string;
    username?: string | null;
    displayUsername?: string | null;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

function fromIncomingHeaders(nodeHeaders: IncomingHttpHeaders): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(nodeHeaders)) {
    if (value === undefined) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const entry of value) {
        headers.append(key, entry);
      }
      continue;
    }

    headers.set(key, value);
  }
  return headers;
}

@Injectable()
export class BetterAuthSessionService {
  async getSession(request: Request): Promise<BetterAuthSession | null> {
    const { auth } = await import('./auth.config');
    const headers = fromIncomingHeaders(request.headers);
    const session = await auth.api.getSession({ headers });
    return session ?? null;
  }

  async requireSession(request: Request): Promise<BetterAuthSession> {
    const session = await this.getSession(request);
    if (!session) {
      throw new UnauthorizedException('Authentication required.');
    }

    return session;
  }
}
