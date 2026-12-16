import {
  getApiRequestScope,
  rewriteScopedAdminPath,
  runWithApiRequestScope,
} from './request-context';

describe('request-context', () => {
  it('rewrites scoped admin paths', () => {
    expect(rewriteScopedAdminPath('/v1/s/alpha/admin/bootstrap')).toEqual({
      serverSlug: 'alpha',
      rewrittenPath: '/v1/admin/bootstrap',
    });
    expect(
      rewriteScopedAdminPath('/v1/s/my-server/admin/profile/publish/stream'),
    ).toEqual({
      serverSlug: 'my-server',
      rewrittenPath: '/v1/admin/profile/publish/stream',
    });
  });

  it('ignores non-admin or malformed scoped paths', () => {
    expect(rewriteScopedAdminPath('/v1/s/alpha/overview')).toBeNull();
    expect(rewriteScopedAdminPath('/v1/admin/bootstrap')).toBeNull();
    expect(rewriteScopedAdminPath('/v1/s//admin/bootstrap')).toBeNull();
  });

  it('stores and reads per-request scope', () => {
    const result = runWithApiRequestScope({ serverSlug: 'alpha' }, () => {
      return getApiRequestScope();
    });

    expect(result).toEqual({ serverSlug: 'alpha' });
    expect(getApiRequestScope()).toBeUndefined();
  });
});
