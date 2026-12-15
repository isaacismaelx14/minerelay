"use client";

import { requestJson } from "@/admin/client/http";
import { getServerSlugForPath } from "@/admin/shared/domain/admin-view";
import type {
  BootstrapPayload,
  FabricVersionsPayload,
} from "@/admin/client/types";

const BOOTSTRAP_CACHE_TTL_MS = 15_000;
const FABRIC_VERSIONS_CACHE_TTL_MS = 60_000;

const bootstrapCache = new Map<
  string,
  { payload: BootstrapPayload; expiresAt: number }
>();
const fabricVersionsCache = new Map<
  string,
  { payload: FabricVersionsPayload; expiresAt: number }
>();

export async function readBootstrapPayload(
  force = false,
): Promise<BootstrapPayload> {
  const cacheScope = getBootstrapCacheScope();
  const now = Date.now();
  const cached = bootstrapCache.get(cacheScope);
  if (!force && cached && cached.expiresAt > now) {
    return cached.payload;
  }
  const payload = await requestJson<BootstrapPayload>(
    "/v1/admin/bootstrap?includeLoaders=true",
    "GET",
  );
  if (payload.fabricVersions?.minecraftVersion) {
    fabricVersionsCache.set(payload.fabricVersions.minecraftVersion, {
      payload: payload.fabricVersions,
      expiresAt: Date.now() + FABRIC_VERSIONS_CACHE_TTL_MS,
    });
  }
  bootstrapCache.set(cacheScope, {
    payload,
    expiresAt: Date.now() + BOOTSTRAP_CACHE_TTL_MS,
  });

  return payload;
}

export async function readFabricVersionsPayload(
  minecraftVersion: string,
  force = false,
): Promise<FabricVersionsPayload> {
  const now = Date.now();
  const cached = fabricVersionsCache.get(minecraftVersion);
  if (!force && cached && cached.expiresAt > now) {
    return cached.payload;
  }
  const payload = await requestJson<FabricVersionsPayload>(
    `/v1/admin/fabric/versions?minecraftVersion=${encodeURIComponent(minecraftVersion)}`,
    "GET",
  );
  fabricVersionsCache.set(minecraftVersion, {
    payload,
    expiresAt: Date.now() + FABRIC_VERSIONS_CACHE_TTL_MS,
  });
  return payload;
}

function getBootstrapCacheScope(): string {
  if (typeof window === "undefined") {
    return "server";
  }

  const serverSlug = getServerSlugForPath(window.location.pathname);
  if (serverSlug) {
    return `server:${serverSlug}`;
  }

  return "legacy";
}
