export const DEV_AUTH_SECRET =
  'minerelay-dev-secret-change-me-before-production-2026';

type AuthSecretEnv = Partial<
  Record<'BETTER_AUTH_SECRET' | 'AUTH_SECRET' | 'NODE_ENV', string>
>;

const DEV_ENVIRONMENTS = new Set(['development', 'test']);

/**
 * Sessions signed with the public dev secret can be forged, so it is only
 * allowed when the environment explicitly says it is local. An unset
 * NODE_ENV (e.g. a misconfigured staging box) must fail instead.
 */
export function resolveAuthSecret(env: AuthSecretEnv): string {
  const configured = env.BETTER_AUTH_SECRET || env.AUTH_SECRET;
  if (configured) return configured;

  if (env.NODE_ENV && DEV_ENVIRONMENTS.has(env.NODE_ENV)) {
    return DEV_AUTH_SECRET;
  }

  throw new Error(
    'BETTER_AUTH_SECRET is required. Set it, or set NODE_ENV=development to use the insecure local secret.',
  );
}
