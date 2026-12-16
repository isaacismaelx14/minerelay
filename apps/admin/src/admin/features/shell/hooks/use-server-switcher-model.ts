"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { usePathname, useRouter } from "next/navigation";

import { requestJson } from "@/admin/client/http";
import type {
  TenantActiveServerPayload,
  TenantCreateServerPayload,
  TenantServerSummary,
} from "@/admin/client/types";
import {
  getAdminPathForView,
  getServerSlugForPath,
  type AdminView,
} from "@/admin/shared/domain/admin-view";

type CreateFormState = {
  name: string;
  address: string;
  slug: string;
};

const DEFAULT_CREATE_FORM: CreateFormState = {
  name: "",
  address: "",
  slug: "",
};

export function useServerSwitcherModel(input: { view: AdminView }) {
  const { view } = input;
  const pathname = usePathname();
  const router = useRouter();
  const [isRoutingPending, startTransition] = useTransition();
  const [servers, setServers] = useState<TenantServerSummary[]>([]);
  const [activeServerSlug, setActiveServerSlug] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState({
    loading: false,
    switching: false,
    creating: false,
  });
  const [error, setError] = useState("");
  const [createForm, setCreateForm] =
    useState<CreateFormState>(DEFAULT_CREATE_FORM);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loadServers = useCallback(async () => {
    setIsBusy((current) => ({ ...current, loading: true }));
    setError("");

    try {
      const [listed, active] = await Promise.all([
        requestJson<TenantServerSummary[]>("/v1/servers", "GET"),
        requestJson<TenantActiveServerPayload>("/v1/servers/active", "GET"),
      ]);

      const adminServers = listed.filter(
        (server) =>
          !server.isArchived && (Boolean(server.role) || server.systemReadOnly),
      );
      setServers(adminServers);

      const scopedSlug = getServerSlugForPath(pathname);
      const nextActiveSlug =
        scopedSlug ||
        active.activeServer?.slug ||
        adminServers[0]?.slug ||
        null;
      setActiveServerSlug(nextActiveSlug);
    } catch (loadError) {
      setError((loadError as Error).message || "Failed to load servers.");
    } finally {
      setIsBusy((current) => ({ ...current, loading: false }));
    }
  }, [pathname]);

  useEffect(() => {
    void loadServers();
  }, [loadServers]);

  useEffect(() => {
    const slug = getServerSlugForPath(pathname);
    if (slug) {
      setActiveServerSlug(slug);
    }
  }, [pathname]);

  const switchServer = useCallback(
    async (serverSlug: string) => {
      const cleanSlug = serverSlug.trim();
      if (!cleanSlug || cleanSlug === activeServerSlug) {
        return;
      }

      setIsBusy((current) => ({ ...current, switching: true }));
      setError("");
      try {
        await requestJson("/v1/servers/switch", "POST", {
          serverSlug: cleanSlug,
        });
        setActiveServerSlug(cleanSlug);
        startTransition(() => {
          router.push(getAdminPathForView(view, { serverSlug: cleanSlug }));
        });
      } catch (switchError) {
        setError((switchError as Error).message || "Failed to switch server.");
      } finally {
        setIsBusy((current) => ({ ...current, switching: false }));
      }
    },
    [activeServerSlug, router, view],
  );

  const createServer = useCallback(async () => {
    const name = createForm.name.trim();
    const address = createForm.address.trim();
    const slug = createForm.slug.trim();

    if (!name || !address) {
      setError("Server name and address are required.");
      return;
    }

    setIsBusy((current) => ({ ...current, creating: true }));
    setError("");
    try {
      const created = await requestJson<TenantCreateServerPayload>(
        "/v1/servers",
        "POST",
        {
          name,
          address,
          ...(slug ? { slug } : {}),
        },
      );

      await requestJson("/v1/servers/switch", "POST", {
        serverSlug: created.slug,
      });
      setIsCreateOpen(false);
      setCreateForm(DEFAULT_CREATE_FORM);
      await loadServers();
      startTransition(() => {
        router.push(getAdminPathForView(view, { serverSlug: created.slug }));
      });
    } catch (createError) {
      setError((createError as Error).message || "Failed to create server.");
    } finally {
      setIsBusy((current) => ({ ...current, creating: false }));
    }
  }, [
    createForm.address,
    createForm.name,
    createForm.slug,
    loadServers,
    router,
    view,
  ]);

  const hasAdminServers = servers.length > 0;
  const activeServer = useMemo(
    () => servers.find((server) => server.slug === activeServerSlug) ?? null,
    [activeServerSlug, servers],
  );

  return {
    servers,
    activeServerSlug,
    activeServer,
    hasAdminServers,
    isBusy: {
      ...isBusy,
      routing: isRoutingPending,
    },
    error,
    createForm,
    setCreateForm,
    isCreateOpen,
    setIsCreateOpen,
    loadServers,
    switchServer,
    createServer,
  };
}
