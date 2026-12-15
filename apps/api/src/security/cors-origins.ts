export const DEV_CORS_ORIGINS = [
  'http://localhost:1420',
  'http://localhost:3001',
  'http://localhost:5173',
  'tauri://localhost',
];

/**
 * The API always sends credentialed CORS responses (cookies, auth headers),
 * so a wildcard would let any site make authenticated requests.
 */
export function resolveCorsOrigins({
  corsOrigin,
  isProd,
}: {
  corsOrigin: string | undefined;
  isProd: boolean;
}): string[] {
  const configured = (corsOrigin ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (configured.includes('*')) {
    throw new Error(
      'CORS_ORIGIN cannot use a wildcard because responses allow credentials. List the allowed origins instead.',
    );
  }

  if (configured.length > 0) return configured;

  if (isProd) {
    throw new Error('CORS_ORIGIN must be configured in production');
  }

  return DEV_CORS_ORIGINS;
}
