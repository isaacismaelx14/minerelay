export type AdminView =
  | "overview"
  | "identity"
  | "assets"
  | "fancy"
  | "servers"
  | "invites"
  | "system"
  | "launcher";

const ADMIN_VIEW_PATHS: Record<AdminView, string> = {
  overview: "/",
  identity: "/identity",
  assets: "/assets",
  fancy: "/fancy-menu",
  servers: "/servers",
  invites: "/invites",
  system: "/system",
  launcher: "/launcher",
};

function normalizePath(pathname: string | null | undefined): string {
  return pathname && pathname !== "" ? pathname : "/";
}

export function getServerSlugForPath(
  pathname: string | null | undefined,
): string | null {
  const normalized = normalizePath(pathname);
  const segments = normalized.split("/").filter(Boolean);
  if (segments[0] !== "s" || !segments[1]) {
    return null;
  }
  return segments[1];
}

function stripServerPrefix(pathname: string): string {
  const serverSlug = getServerSlugForPath(pathname);
  if (!serverSlug) {
    return pathname;
  }

  const basePrefix = `/s/${serverSlug}`;
  const stripped = pathname.slice(basePrefix.length);
  return stripped === "" ? "/" : stripped;
}

export function getAdminPathForView(
  view: AdminView,
  input?: { serverSlug?: string | null },
): string {
  const basePath = ADMIN_VIEW_PATHS[view];
  if (view === "system") {
    return basePath;
  }
  const serverSlug = input?.serverSlug?.trim();
  if (!serverSlug) {
    return basePath;
  }

  if (basePath === "/") {
    return `/s/${serverSlug}`;
  }

  return `/s/${serverSlug}${basePath}`;
}

export function getAdminViewForPath(
  pathname: string | null | undefined,
): AdminView {
  const normalized = stripServerPrefix(normalizePath(pathname));
  if (normalized === "/identity") {
    return "identity";
  }
  if (
    normalized === "/assets" ||
    normalized === "/assets/mods" ||
    normalized === "/assets/resourcepacks" ||
    normalized === "/assets/shaderpacks"
  ) {
    return "assets";
  }
  if (normalized === "/fancy-menu") {
    return "fancy";
  }
  if (normalized === "/servers") {
    return "servers";
  }
  if (normalized === "/invites") {
    return "invites";
  }
  if (normalized === "/system") {
    return "system";
  }
  if (normalized === "/launcher") {
    return "launcher";
  }
  return "overview";
}
