import { type SyntheticEvent } from "react";
import type { AdminMod } from "@/admin/client/types";

export const CART_STORAGE_KEY = "admin-mod-cart";
export const MODRINTH_FALLBACK_ICON_URL = "https://modrinth.com/favicon.ico";

export type CartEntry = {
  projectId: string;
  title: string;
  iconUrl?: string;
  slug?: string;
  deps: Array<{ projectId: string; title: string }>;
};

export type SideSupport = "required" | "optional" | "unsupported";

export function normalizeSideSupport(value: unknown): SideSupport | undefined {
  if (value === "required" || value === "optional" || value === "unsupported") {
    return value;
  }
  return undefined;
}

export function sideBadgeStyle(side?: SideSupport): {
  bg: string;
  dot: string;
  label: string;
} {
  if (side === "required") {
    return {
      bg: "bg-[var(--color-success-bg)] border-[var(--color-success-border-strong)]",
      dot: "bg-[var(--color-success)]",
      label: "text-[var(--color-success-bright)]",
    };
  }
  if (side === "unsupported") {
    return {
      bg: "bg-[var(--color-danger-bg)] border-[var(--color-danger-border)]",
      dot: "bg-[var(--color-danger)]",
      label: "text-[var(--color-danger-bright)]",
    };
  }
  return {
    bg: "bg-white/[0.03] border-white/10",
    dot: "bg-[var(--color-text-muted)]",
    label: "text-[var(--color-text-muted)]",
  };
}

export function sideTooltipText(
  env: "Client" | "Server",
  side?: SideSupport,
): string {
  if (side === "required") {
    return `This mod must be installed on the ${env.toLowerCase()} to work.`;
  }
  if (side === "unsupported") {
    return `This mod does not run on the ${env.toLowerCase()}.`;
  }
  return `This mod can optionally be installed on the ${env.toLowerCase()}.`;
}

export function serverRequirementHint(input: {
  clientSide?: SideSupport;
  serverSide?: SideSupport;
}): string | null {
  if (input.clientSide === "unsupported") {
    return "Not supported on client";
  }
  if (input.serverSide === "required") {
    return "Required in server";
  }
  if (input.serverSide === "optional") {
    return "Can install on server";
  }
  return null;
}

export function installedHint(
  mod: AdminMod,
  hasServerIntegration: boolean,
): string | null {
  if (hasServerIntegration) {
    return null;
  }
  return serverRequirementHint({
    clientSide: normalizeSideSupport(mod.clientSide),
    serverSide: normalizeSideSupport(mod.serverSide),
  });
}

export function loadCartFromStorage(): CartEntry[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveCartToStorage(cart: CartEntry[]): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // ignore
  }
}

export function handleInstalledIconError(
  event: SyntheticEvent<HTMLImageElement>,
) {
  const image = event.currentTarget;
  if (image.dataset.fallbackApplied === "true") {
    image.style.display = "none";
    image.nextElementSibling?.classList.remove("hidden");
    return;
  }
  image.dataset.fallbackApplied = "true";
  image.src = MODRINTH_FALLBACK_ICON_URL;
}
