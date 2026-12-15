import type { Request } from 'express';
import type { BetterAuthSession } from './auth-session.service';

export type AuthenticatedUser = BetterAuthSession['user'];
export type AuthenticatedSession = BetterAuthSession['session'];

export interface AuthenticatedRequest extends Request {
  auth: BetterAuthSession | null;
  authUser?: AuthenticatedUser;
  authSession?: AuthenticatedSession;
}
