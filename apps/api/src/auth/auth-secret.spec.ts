import { DEV_AUTH_SECRET, resolveAuthSecret } from './auth-secret';

describe('resolveAuthSecret', () => {
  it('uses BETTER_AUTH_SECRET when set', () => {
    expect(
      resolveAuthSecret({ BETTER_AUTH_SECRET: 'real', NODE_ENV: 'production' }),
    ).toBe('real');
  });

  it('falls back to AUTH_SECRET', () => {
    expect(resolveAuthSecret({ AUTH_SECRET: 'legacy' })).toBe('legacy');
  });

  it.each(['development', 'test'])(
    'allows the dev secret only when NODE_ENV is %s',
    (nodeEnv) => {
      expect(resolveAuthSecret({ NODE_ENV: nodeEnv })).toBe(DEV_AUTH_SECRET);
    },
  );

  it.each([undefined, '', 'production', 'staging'])(
    'refuses to start without a secret when NODE_ENV is %p',
    (nodeEnv) => {
      expect(() => resolveAuthSecret({ NODE_ENV: nodeEnv })).toThrow(
        /BETTER_AUTH_SECRET/,
      );
    },
  );
});
