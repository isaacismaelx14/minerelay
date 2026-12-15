import { ServerMemberRole } from '@prisma/client';

export const DEFAULT_SERVER_LIMIT = 5;
export const DEFAULT_INVITE_TTL_HOURS = 168;

export const BUILT_IN_MEMBER_ROLES = [
  ServerMemberRole.owner,
  ServerMemberRole.admin,
  ServerMemberRole.content_manager,
  ServerMemberRole.server_status_controller,
  ServerMemberRole.guest,
] as const;

export type BuiltInMemberRole = (typeof BUILT_IN_MEMBER_ROLES)[number];

export function isBuiltInMemberRole(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }

  return BUILT_IN_MEMBER_ROLES.includes(value as BuiltInMemberRole);
}

export function normalizeServerSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}
