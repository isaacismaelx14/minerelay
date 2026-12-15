import {
  PrismaClient,
  ServerInvitationStatus,
  ServerInvitationType,
} from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { organization } from 'better-auth/plugins/organization';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { username } from 'better-auth/plugins/username';
import { createPrismaClientOptions } from '../db/prisma-client-options';
import { DISCORD_GUILDS_JOIN_SCOPE } from './discord-scopes';
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
} from '../email/auth-emails';
import { createEmailSenderFromEnv } from '../email/create-email-sender';
import type { EmailMessage } from '../email/email-sender';

function apiError(
  status: ConstructorParameters<typeof APIError>[0],
  body?: ConstructorParameters<typeof APIError>[1],
): Error {
  // better-auth's bundled `APIError` type resolves incompletely under this
  // project's CJS module resolution (missing Error's `name`/`message`),
  // even though the runtime class does extend Error.
  return new APIError(status, body) as unknown as Error;
}

const prisma = new PrismaClient(createPrismaClientOptions());
const emailSender = createEmailSenderFromEnv(process.env);

/**
 * Fire-and-forget on purpose: awaiting delivery would make responses for
 * existing accounts measurably slower, leaking which emails are registered.
 */
function dispatchEmail(message: EmailMessage, userId: string): void {
  void emailSender.send(message).catch((error: unknown) => {
    console.error('[auth] failed to send email', {
      userId,
      subject: message.subject,
      error: (error as Error).message,
    });
  });
}

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,24}$/;
const DEV_AUTH_SECRET = 'minerelay-dev-secret-change-me-before-production-2026';
const DEFAULT_SERVER_LIMIT = 5;
const DEFAULT_INVITE_TTL_HOURS = 168;

function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const value = raw.trim();
  if (!USERNAME_REGEX.test(value)) {
    return null;
  }
  return value.toLowerCase();
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const value = raw.trim().toLowerCase();
  return value.length > 3 && value.includes('@') ? value : null;
}

function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function resolveInviteBypass(
  token: string | null,
  now: Date,
): Promise<boolean> {
  if (!token) {
    return false;
  }

  const invitation = await prisma.serverInvitation.findFirst({
    where: {
      tokenHash: hashInviteToken(token),
      type: ServerInvitationType.link,
      status: ServerInvitationStatus.pending,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    select: { id: true },
  });

  return Boolean(invitation);
}

async function pickGeneratedUsername(
  seed: string,
  maxAttempts = 30,
): Promise<string> {
  const clean = seed.replace(/[^A-Za-z0-9_]/g, '');
  const base = (clean || 'player').slice(0, 24);
  const initial = base.length >= 3 ? base : `${base}user`;
  const normalizedInitial = initial.toLowerCase().slice(0, 24);

  const initialTaken = await prisma.user.findUnique({
    where: { username: normalizedInitial },
    select: { id: true },
  });
  if (!initialTaken) {
    return normalizedInitial;
  }

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const suffix = randomBytes(3).toString('hex');
    const candidate = `${normalizedInitial.slice(0, 24 - suffix.length)}${suffix}`;
    const taken = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!taken) {
      return candidate;
    }
  }

  throw apiError('BAD_REQUEST', {
    message: 'Unable to allocate username. Please try again.',
  });
}

function readPossibleInviteToken(input: {
  body: unknown;
  headers?: Headers;
  query?: unknown;
}): string | null {
  const body =
    input.body && typeof input.body === 'object'
      ? (input.body as Record<string, unknown>)
      : {};
  const query =
    input.query && typeof input.query === 'object'
      ? (input.query as Record<string, unknown>)
      : {};

  const fromBody = body.inviteToken;
  if (typeof fromBody === 'string' && fromBody.trim().length > 0) {
    return fromBody.trim();
  }

  const fromQuery = query.inviteToken;
  if (typeof fromQuery === 'string' && fromQuery.trim().length > 0) {
    return fromQuery.trim();
  }

  const fromHeader = input.headers?.get('x-mrl-invite-token');
  if (typeof fromHeader === 'string' && fromHeader.trim().length > 0) {
    return fromHeader.trim();
  }

  return null;
}

const authSecretValue =
  process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET;
if (!authSecretValue && process.env.NODE_ENV === 'production') {
  throw new Error(
    'BETTER_AUTH_SECRET environment variable is required in production.',
  );
}
const authSecret = authSecretValue || DEV_AUTH_SECRET;
const authBaseUrl =
  process.env.BETTER_AUTH_URL ||
  process.env.PUBLIC_BASE_URL ||
  'http://localhost:3000';

function normalizeOrigin(raw: string): string | null {
  const value = raw.trim();
  if (!value || value === '*') {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function collectTrustedOrigins(): string[] {
  const defaults = [
    authBaseUrl,
    'http://localhost:3001',
    'http://localhost:5173',
    'http://localhost:1420',
    'tauri://localhost',
  ];
  const configured =
    `${process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? ''},${process.env.CORS_ORIGIN ?? ''}`
      .split(',')
      .map((value) => normalizeOrigin(value))
      .filter((value): value is string => Boolean(value));
  const base = defaults
    .map((value) => normalizeOrigin(value))
    .filter((value): value is string => Boolean(value));

  return Array.from(new Set([...base, ...configured]));
}

const trustedOrigins = collectTrustedOrigins();

export const auth = betterAuth({
  appName: 'MineRelay',
  baseURL: authBaseUrl,
  basePath: '/v1/auth',
  trustedOrigins,
  secret: authSecret,
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    freshAge: 60 * 60 * 24,
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) => {
      dispatchEmail(buildPasswordResetEmail({ to: user.email, url }), user.id);
      return Promise.resolve();
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: ({ user, url }) => {
      dispatchEmail(buildVerificationEmail({ to: user.email, url }), user.id);
      return Promise.resolve();
    },
  },
  socialProviders: {
    discord: {
      clientId: process.env.DISCORD_CLIENT_ID || '',
      clientSecret: process.env.DISCORD_CLIENT_SECRET || '',
      // Added to the default identify + email scopes.
      scope: [DISCORD_GUILDS_JOIN_SCOPE],
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['discord'],
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const requestedUsername = normalizeUsername(user.username);
          const generatedSeed =
            typeof user.name === 'string' && user.name.trim().length > 0
              ? user.name
              : typeof user.email === 'string'
                ? user.email.split('@')[0] || 'player'
                : 'player';
          const usernameValue =
            requestedUsername || (await pickGeneratedUsername(generatedSeed));

          return {
            data: {
              ...user,
              username: usernameValue,
              displayUsername:
                typeof user.displayUsername === 'string' &&
                user.displayUsername.trim().length > 0
                  ? user.displayUsername.trim()
                  : usernameValue,
            },
          };
        },
      },
      update: {
        before: async (user, context) => {
          if (user.username === undefined) {
            return;
          }

          const body = context?.body as Record<string, unknown> | undefined;
          const params = context?.params as Record<string, unknown> | undefined;
          const userId: unknown =
            context?.context.session?.user?.id || body?.userId || params?.id;
          if (typeof userId !== 'string' || userId.length === 0) {
            throw apiError('BAD_REQUEST', {
              message: 'Unable to resolve user for username update.',
            });
          }

          const normalized = normalizeUsername(user.username);
          if (!normalized) {
            throw apiError('BAD_REQUEST', {
              message:
                'Username must match ^[A-Za-z0-9_]{3,24}$ and cannot include spaces.',
            });
          }

          const existing = await prisma.user.findUnique({
            where: { id: userId },
            select: { username: true },
          });
          if (!existing) {
            throw apiError('NOT_FOUND', { message: 'User not found.' });
          }

          if (existing.username && existing.username !== normalized) {
            throw apiError('BAD_REQUEST', {
              message: 'Username is immutable after it has been set.',
            });
          }

          return {
            data: {
              ...user,
              username: normalized,
              displayUsername:
                typeof user.displayUsername === 'string' &&
                user.displayUsername.trim().length > 0
                  ? user.displayUsername.trim()
                  : normalized,
            },
          };
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path.startsWith('/organization/invite') ||
        ctx.path.startsWith('/organization/accept') ||
        ctx.path.startsWith('/organization/reject') ||
        ctx.path.startsWith('/organization/cancel')
      ) {
        throw apiError('FORBIDDEN', {
          message:
            'Native organization invites are disabled. Use the /v1/servers/:slug/invites API instead.',
        });
      }

      if (!ctx.path.endsWith('/sign-up/email')) {
        return;
      }

      const emailNormalized = normalizeEmail(
        (ctx.body as Record<string, unknown> | null)?.email,
      );
      if (!emailNormalized) {
        throw apiError('BAD_REQUEST', {
          message: 'Email is required for sign-up.',
        });
      }

      const now = new Date();
      const inviteToken = readPossibleInviteToken({
        body: ctx.body,
        headers: ctx.headers,
        query: ctx.query,
      });

      const [allowlistEntry, inviteBypass] = await Promise.all([
        prisma.allowlistEntry.findFirst({
          where: {
            emailNormalized,
            revokedAt: null,
          },
          select: { id: true },
        }),
        resolveInviteBypass(inviteToken, now),
      ]);

      if (!allowlistEntry && !inviteBypass) {
        throw apiError('FORBIDDEN', {
          message:
            'Sign-up is currently beta-gated. Ask for an invite link or allowlist access.',
        });
      }
    }),
  },
  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 24,
      usernameValidator: (value) => /^[A-Za-z0-9_]{3,24}$/.test(value),
      usernameNormalization: (value) => value.toLowerCase(),
    }),
    organization({
      allowUserToCreateOrganization: false,
      organizationLimit: DEFAULT_SERVER_LIMIT,
      invitationExpiresIn: DEFAULT_INVITE_TTL_HOURS * 60 * 60,
      teams: { enabled: false },
    }),
    twoFactor({
      issuer: 'MineRelay',
    }),
  ],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
