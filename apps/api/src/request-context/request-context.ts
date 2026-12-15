import { AsyncLocalStorage } from 'node:async_hooks';

export type ApiRequestScope = {
  serverSlug: string | null;
};

type ScopedAdminRewrite = {
  serverSlug: string;
  rewrittenPath: string;
};

const requestScopeStorage = new AsyncLocalStorage<ApiRequestScope>();

const SCOPED_ADMIN_PATH_PATTERN = /^\/v1\/s\/([^/?#]+)(\/admin(?:\/[^?#]*)?)$/;

export function runWithApiRequestScope<T>(
  scope: ApiRequestScope,
  callback: () => T,
): T {
  return requestScopeStorage.run(scope, callback);
}

export function getApiRequestScope(): ApiRequestScope | undefined {
  return requestScopeStorage.getStore();
}

export function rewriteScopedAdminPath(
  pathname: string,
): ScopedAdminRewrite | null {
  const match = SCOPED_ADMIN_PATH_PATTERN.exec(pathname);
  if (!match) {
    return null;
  }

  const encodedSlug = match[1];
  if (!encodedSlug) {
    return null;
  }
  const adminPath = match[2] || '/admin';
  const rewrittenPath = `/v1${adminPath}`;

  try {
    const serverSlug = decodeURIComponent(encodedSlug).trim();
    if (!serverSlug) {
      return null;
    }

    return {
      serverSlug,
      rewrittenPath,
    };
  } catch {
    return null;
  }
}
