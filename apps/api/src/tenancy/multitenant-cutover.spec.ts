import {
  allocateUniqueSlug,
  isServerBackfilled,
  pickBackfillOwnerId,
} from './multitenant-cutover';

describe('multitenant cutover helpers', () => {
  describe('allocateUniqueSlug', () => {
    it('returns the normalized base slug when it is free', () => {
      const taken = new Set<string>();

      expect(allocateUniqueSlug('My Server', 'abcdef123', taken)).toBe(
        'my-server',
      );
      expect(taken.has('my-server')).toBe(true);
    });

    it('appends a numeric suffix when the slug is already taken', () => {
      const taken = new Set(['survival', 'survival-2']);

      expect(allocateUniqueSlug('Survival', 'abcdef123', taken)).toBe(
        'survival-3',
      );
    });

    it('falls back to an id-based slug when the base normalizes to empty', () => {
      const taken = new Set<string>();

      expect(allocateUniqueSlug('!!!', 'abcdef1234', taken)).toBe(
        'server-abcdef12',
      );
    });

    it('keeps suffixed slugs within the 63 character limit', () => {
      const base = 'a'.repeat(63);
      const taken = new Set([base]);

      const slug = allocateUniqueSlug(base, 'abcdef123', taken);

      expect(slug).toBe(`${'a'.repeat(61)}-2`);
      expect(slug.length).toBeLessThanOrEqual(63);
    });
  });

  describe('pickBackfillOwnerId', () => {
    it('keeps an existing owner', () => {
      expect(
        pickBackfillOwnerId({
          currentOwnerId: 'owner-1',
          systemOwnerIds: ['sys-1'],
          firstUserId: 'user-1',
        }),
      ).toBe('owner-1');
    });

    it('prefers the first bootstrapped system owner over the oldest user', () => {
      expect(
        pickBackfillOwnerId({
          currentOwnerId: null,
          systemOwnerIds: ['sys-1', 'sys-2'],
          firstUserId: 'user-1',
        }),
      ).toBe('sys-1');
    });

    it('falls back to the oldest user, then null', () => {
      expect(
        pickBackfillOwnerId({
          currentOwnerId: null,
          systemOwnerIds: [],
          firstUserId: 'user-1',
        }),
      ).toBe('user-1');
      expect(
        pickBackfillOwnerId({
          currentOwnerId: null,
          systemOwnerIds: [],
          firstUserId: null,
        }),
      ).toBeNull();
    });
  });

  describe('isServerBackfilled', () => {
    it('is true only when slug, organization and owner are all set', () => {
      expect(
        isServerBackfilled({
          slug: 's',
          organizationId: 'o',
          ownerUserId: 'u',
        }),
      ).toBe(true);
      expect(
        isServerBackfilled({
          slug: 's',
          organizationId: 'o',
          ownerUserId: null,
        }),
      ).toBe(false);
    });
  });
});
