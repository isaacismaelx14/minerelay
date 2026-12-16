"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { requestJson } from "@/admin/client/http";
import { Button, DiscoverModal, Tooltip } from "@minerelay/ui";
import { useModManagerPageModel } from "../hooks/use-mod-manager-page-model";
import {
  normalizeSideSupport,
  sideBadgeStyle,
  sideTooltipText,
  serverRequirementHint,
  loadCartFromStorage,
  saveCartToStorage,
  type CartEntry,
  type SideSupport,
} from "./mod-domain";
import { ExternalLinkIcon, UiIcon } from "./mod-icons";

export function AddModsModal({
  onClose,
  onInstall,
}: {
  onClose: () => void;
  onInstall: (cart: CartEntry[]) => void;
}) {
  const {
    searchResults,
    dependencyMap,
    selectedMods,
    statuses,
    setStatus,
    form,
    exaroton,
    isBusy,
    setSearchQuery,
    searchMods,
    analyzeDeps,
  } = useModManagerPageModel();
  const [cart, setCart] = useState<CartEntry[]>(loadCartFromStorage);
  const [localQuery, setLocalQuery] = useState("");
  const [isLoadingPopular, setIsLoadingPopular] = useState(false);
  const [popularResults, setPopularResults] = useState<typeof searchResults>(
    [],
  );
  const loadedPopularKeyRef = useRef<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasRestoredCart] = useState(() => loadCartFromStorage().length > 0);

  useEffect(() => {
    if (searchResults.length > 0 || localQuery) return;

    const mcVersion = form.minecraftVersion.trim();
    if (!mcVersion) return;

    const currentKey = `popular:${mcVersion}`;
    if (loadedPopularKeyRef.current === currentKey) return;
    loadedPopularKeyRef.current = currentKey;

    let cancelled = false;

    const loadPopularMods = async () => {
      setIsLoadingPopular(true);

      const searchParams = new URLSearchParams({
        query: "",
        minecraftVersion: mcVersion,
      });

      try {
        const results = await requestJson<
          Array<{
            projectId: string;
            slug: string;
            title: string;
            description: string;
            author: string;
            iconUrl?: string;
            categories?: string[];
            latestVersion?: string;
            clientSide?: SideSupport;
            serverSide?: SideSupport;
          }>
        >(`/v1/admin/mods/search?${searchParams}`, "GET");

        if (cancelled) return;

        setSearchQuery("");
        if (results.length > 0) {
          setPopularResults(results);
        }
      } finally {
        if (cancelled) return;
        setIsLoadingPopular(false);
      }
    };

    void loadPopularMods();
    return () => {
      cancelled = true;
    };
  }, [form.minecraftVersion, localQuery, searchResults.length, setSearchQuery]);

  const displayResults = localQuery
    ? searchResults
    : searchResults.length > 0
      ? searchResults
      : popularResults;
  const isPopularView =
    !localQuery && searchResults.length === 0 && popularResults.length > 0;

  const installedIds = useMemo(
    () =>
      new Set(
        selectedMods.map((mod) => mod.projectId).filter(Boolean) as string[],
      ),
    [selectedMods],
  );
  const cartIds = useMemo(
    () => new Set(cart.map((entry) => entry.projectId)),
    [cart],
  );

  const handleQueryChange = (value: string) => {
    setLocalQuery(value);
    setSearchQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (value.trim()) {
        void searchMods();
      }
    }, 500);
  };

  const addToCart = async (result: (typeof searchResults)[number]) => {
    if (cartIds.has(result.projectId) || installedIds.has(result.projectId)) {
      return;
    }

    let deps: Array<{ projectId: string; title: string }> = [];
    const fromCache = dependencyMap[result.projectId];
    if (fromCache) {
      deps = fromCache.dependencyDetails;
    } else if (form.minecraftVersion.trim()) {
      const analysis = await analyzeDeps(result.projectId);
      deps = analysis?.dependencyDetails ?? [];
    }

    const entry: CartEntry = {
      projectId: result.projectId,
      title: result.title,
      iconUrl: result.iconUrl,
      slug: result.slug,
      deps,
    };
    setCart((prev) => {
      const next = [...prev, entry];
      saveCartToStorage(next);
      return next;
    });

    if (!exaroton.connected) {
      const hint = serverRequirementHint({
        clientSide: normalizeSideSupport(result.clientSide),
        serverSide: normalizeSideSupport(result.serverSide),
      });
      if (hint) {
        setStatus(
          "mods",
          `Warning: ${result.title} - ${hint}. Without server integration, installs are client-only.`,
          "error",
        );
      }
    }
  };

  const removeFromCart = (projectId: string) => {
    setCart((prev) => {
      const next = prev.filter((entry) => entry.projectId !== projectId);
      saveCartToStorage(next);
      return next;
    });
  };

  const clearCart = () => {
    setCart([]);
    saveCartToStorage([]);
  };

  return (
    <DiscoverModal
      title="Add Mods"
      icon="explore"
      searchPlaceholder="Search Modrinth for mods..."
      searchQuery={localQuery}
      onSearchQueryChange={handleQueryChange}
      onClose={onClose}
      sidebar={
        <div className="flex flex-col gap-[16px]">
          <div className="font-bold text-[1.1rem] text-[var(--color-text-primary)] flex items-center justify-between border-b border-[var(--color-line)] pb-[12px] m-0">
            Queue
            {cart.length > 0 ? (
              <span className="bg-[var(--color-brand-primary)] text-white text-[0.8rem] py-[2px] px-[8px] rounded-full">
                {cart.length}
              </span>
            ) : null}
          </div>

          {cart.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-[12px] text-[0.9rem] text-[var(--color-text-muted)] opacity-70 p-[24px]">
              <span style={{ fontSize: "2rem" }}>🧺</span>
              <span>Add mods from search to queue them for install.</span>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-[8px]">
              {cart.map((entry) => (
                <div
                  key={entry.projectId}
                  className="flex items-center gap-[12px] bg-black/10 p-[10px_12px] rounded-lg border border-[var(--color-line)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={entry.iconUrl || "https://modrinth.com/favicon.ico"}
                    alt={entry.title}
                    className="w-[28px] h-[28px] rounded shrink-0 object-contain shadow-sm"
                    onError={(event) => {
                      event.currentTarget.src =
                        "https://modrinth.com/favicon.ico";
                    }}
                  />
                  <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                    <div className="text-sm font-semibold whitespace-nowrap overflow-hidden text-ellipsis text-[var(--color-text-primary)]">
                      <a
                        href={`https://modrinth.com/mod/${entry.slug ?? entry.projectId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--color-text-primary)] no-underline inline-flex items-center gap-[6px] transition-colors duration-150 hover:text-[var(--color-brand-primary)]"
                        title="View on Modrinth"
                      >
                        {entry.title}
                        <ExternalLinkIcon />
                      </a>
                    </div>
                    {entry.deps.length > 0 ? (
                      <div className="text-[11px] uppercase font-bold text-[var(--color-warning)]">
                        +{entry.deps.length} deps
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)] transition-colors border border-transparent shrink-0"
                    onClick={() => removeFromCart(entry.projectId)}
                    title="Remove from cart"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      }
      footer={
        <>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <Button variant="outline" size="md" onClick={onClose}>
              Cancel
            </Button>
            {cart.length > 0 ? (
              <Button variant="danger" size="md" onClick={clearCart}>
                Clear All
              </Button>
            ) : null}
          </div>
          <Button
            variant="primary"
            size="md"
            disabled={cart.length === 0 || isBusy.install}
            onClick={() => onInstall(cart)}
          >
            {isBusy.install
              ? "Installing..."
              : `Install ${cart.length > 0 ? `${String(cart.length)} mod${cart.length !== 1 ? "s" : ""}` : "queue"}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-[16px]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold flex items-center gap-2 m-0">
            <UiIcon
              className="w-[18px] h-[18px] text-[var(--color-text-muted)]"
              name={
                localQuery
                  ? "search"
                  : isPopularView
                    ? "trending_up"
                    : "explore"
              }
            />
            {localQuery
              ? `Search Results`
              : isPopularView
                ? "Most popular mods (by followers)"
                : statuses.mods.text || "Mods"}
          </h3>
          {isBusy.search || isLoadingPopular ? (
            <span className="text-[0.8rem] text-[var(--color-text-muted)] animate-pulse font-medium">
              Loading...
            </span>
          ) : null}
        </div>

        {hasRestoredCart && cart.length > 0 ? (
          <div className="bg-[var(--color-warning)]/10 text-[var(--color-warning)] border border-[var(--color-warning)]/20 p-3 rounded-xl text-sm font-semibold flex items-center gap-2">
            <UiIcon className="w-[18px] h-[18px]" name="info" />
            Cart restored from previous session.
          </div>
        ) : null}

        {displayResults.length === 0 && !isLoadingPopular && !isBusy.search ? (
          <p className="text-[0.9rem] text-[var(--color-text-muted)] leading-[1.5] m-0">
            {localQuery
              ? "No results. Try a different query."
              : "Search for a mod to get started."}
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-5">
            {displayResults.map((result) => {
              const dep = dependencyMap[result.projectId];
              const inCart = cartIds.has(result.projectId);
              const installed = installedIds.has(result.projectId);
              const clientSide = normalizeSideSupport(result.clientSide);
              const serverSide = normalizeSideSupport(result.serverSide);
              const serverHint = serverRequirementHint({
                clientSide,
                serverSide,
              });
              return (
                <div
                  key={result.projectId}
                  className={`bg-[var(--color-bg-card)] border border-[var(--color-line)] rounded-xl p-5 flex flex-col gap-4 transition-all group ${inCart ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/5" : "hover:border-[var(--color-brand-primary)]/50"} ${installed ? "opacity-60 grayscale" : ""}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="w-14 h-14 bg-black/20 rounded-xl flex items-center justify-center border border-[var(--color-line)] shrink-0 overflow-hidden shadow-inner p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          result.iconUrl || "https://modrinth.com/favicon.ico"
                        }
                        alt={result.title}
                        className="w-full h-full object-contain"
                        onError={(event) => {
                          event.currentTarget.src =
                            "https://modrinth.com/favicon.ico";
                        }}
                      />
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[11px] font-bold text-[var(--color-text-muted)] uppercase">
                        ID
                      </span>
                      <span
                        className="text-xs font-medium max-w-[80px] truncate"
                        title={result.projectId}
                      >
                        {result.projectId}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1">
                    <h4 className="font-bold text-lg group-hover:text-[var(--color-brand-primary)] transition-colors line-clamp-1 m-0">
                      <a
                        href={`https://modrinth.com/mod/${result.slug || result.projectId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--color-text-primary)] no-underline inline-flex items-center gap-[6px] transition-colors duration-150 group-hover:text-[var(--color-brand-primary)]"
                        title="View on Modrinth"
                      >
                        {result.title}
                        <ExternalLinkIcon />
                      </a>
                    </h4>
                    <p
                      className="text-xs text-[var(--color-text-muted)] line-clamp-2 mt-1 m-0"
                      title={result.description}
                    >
                      {result.description}
                    </p>

                    {(dep && dep.requiresDependencies) || installed ? (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {dep && dep.requiresDependencies ? (
                          <Tooltip
                            content={
                              <>
                                <span className="font-bold text-[var(--color-warning-bright)]">
                                  {dep.dependencyDetails.length} dependencies
                                </span>{" "}
                                will be auto-installed:{" "}
                                {dep.dependencyDetails
                                  .map((d) => d.title)
                                  .join(", ")}
                              </>
                            }
                          >
                            <span className="px-2.5 py-1 rounded-lg bg-[var(--color-warning)]/8 text-[var(--color-warning-bright)] text-[11px] font-bold border border-[var(--color-warning)]/20 flex items-center gap-1.5 backdrop-blur-sm cursor-default">
                              <UiIcon
                                className="w-[11px] h-[11px]"
                                name="extension"
                              />
                              {dep.dependencyDetails.length} deps
                            </span>
                          </Tooltip>
                        ) : null}
                        {installed ? (
                          <Tooltip content="This mod is already in your profile.">
                            <span className="px-2.5 py-1 rounded-lg bg-[var(--color-success)]/10 text-[var(--color-success-bright)] text-[11px] font-bold border border-[var(--color-success)]/20 flex items-center gap-1.5 backdrop-blur-sm cursor-default">
                              <UiIcon
                                className="w-[11px] h-[11px]"
                                name="check_circle"
                              />
                              Installed
                            </span>
                          </Tooltip>
                        ) : null}
                      </div>
                    ) : null}
                    {exaroton.connected ? (
                      (() => {
                        const cs = sideBadgeStyle(clientSide);
                        const ss = sideBadgeStyle(serverSide);
                        return (
                          <div className="flex items-center gap-2 mt-2.5">
                            <Tooltip
                              content={sideTooltipText("Client", clientSide)}
                            >
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-default ${cs.bg}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${cs.dot} shrink-0`}
                                />
                                <span className={cs.label}>Client</span>
                              </span>
                            </Tooltip>
                            <Tooltip
                              content={sideTooltipText("Server", serverSide)}
                            >
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-default ${ss.bg}`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${ss.dot} shrink-0`}
                                />
                                <span className={ss.label}>Server</span>
                              </span>
                            </Tooltip>
                          </div>
                        );
                      })()
                    ) : serverHint ? (
                      <div className="mt-2.5">
                        <span className="inline-flex items-center rounded-md border border-[var(--color-line)] bg-black/20 px-2 py-1 text-[11px] font-semibold text-[var(--color-text-secondary)]">
                          {serverHint}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-4 border-t border-[var(--color-line)]">
                    <div className="flex flex-col min-w-0 flex-1 mr-2">
                      <span className="text-[11px] font-bold text-[var(--color-text-muted)] uppercase">
                        Author
                      </span>
                      <span className="text-xs font-medium truncate">
                        {result.author || "Unknown"}
                      </span>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      {installed ? null : inCart ? (
                        <button
                          type="button"
                          className="px-4 py-2 rounded-lg bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-xs font-bold hover:bg-[var(--color-danger)]/20 cursor-pointer border border-transparent hover:border-[var(--color-danger)]/30 transition-colors"
                          onClick={() => removeFromCart(result.projectId)}
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer border border-transparent hover:border-[var(--color-brand-primary)]/30"
                          onClick={() => void addToCart(result)}
                        >
                          Add to Queue
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DiscoverModal>
  );
}
