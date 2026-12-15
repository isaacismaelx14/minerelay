import { normalizeServerSlug } from './tenancy.constants';

const MAX_SLUG_LENGTH = 63;

/**
 * Picks a slug that is not in `taken` and reserves it. Server and organization
 * slugs are both unique, so the cutover must dedupe servers sharing a name.
 */
export function allocateUniqueSlug(
  rawBase: string,
  serverId: string,
  taken: Set<string>,
): string {
  const base = normalizeServerSlug(rawBase) || `server-${serverId.slice(0, 8)}`;

  let candidate = base;
  for (let suffix = 2; taken.has(candidate); suffix += 1) {
    const tail = `-${suffix}`;
    candidate = `${base.slice(0, MAX_SLUG_LENGTH - tail.length)}${tail}`;
  }

  taken.add(candidate);
  return candidate;
}

export function pickBackfillOwnerId(input: {
  currentOwnerId: string | null;
  systemOwnerIds: string[];
  firstUserId: string | null;
}): string | null {
  return (
    input.currentOwnerId ?? input.systemOwnerIds[0] ?? input.firstUserId ?? null
  );
}

export function isServerBackfilled(server: {
  slug: string | null;
  organizationId: string | null;
  ownerUserId: string | null;
}): boolean {
  return Boolean(server.slug && server.organizationId && server.ownerUserId);
}
