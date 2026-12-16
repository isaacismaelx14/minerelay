import { DEV_CORS_ORIGINS, resolveCorsOrigins } from './cors-origins';

describe('resolveCorsOrigins', () => {
  it('returns the configured origins, trimmed', () => {
    expect(
      resolveCorsOrigins({
        corsOrigin: ' https://admin.example.com , tauri://localhost ',
        isProd: true,
      }),
    ).toEqual(['https://admin.example.com', 'tauri://localhost']);
  });

  it('uses local dev origins when nothing is configured outside production', () => {
    expect(
      resolveCorsOrigins({ corsOrigin: undefined, isProd: false }),
    ).toEqual(DEV_CORS_ORIGINS);
  });

  it('requires origins in production', () => {
    expect(() => resolveCorsOrigins({ corsOrigin: '', isProd: true })).toThrow(
      /CORS_ORIGIN/,
    );
  });

  it.each([true, false])(
    'rejects a wildcard because requests carry credentials (prod: %p)',
    (isProd) => {
      expect(() =>
        resolveCorsOrigins({ corsOrigin: 'https://a.example.com,*', isProd }),
      ).toThrow(/wildcard/i);
    },
  );
});
