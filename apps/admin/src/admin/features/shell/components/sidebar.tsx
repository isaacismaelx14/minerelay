"use client";

import { memo } from "react";

import { MineRelayLogo } from "@/admin/shared/ui/minerelay-logo";
import {
  Button,
  Modal,
  ModalHeader,
  Select,
  TextInput,
  ui,
} from "@minerelay/ui";
import { useAdminStoreSelector } from "@/admin/shared/store/admin-store";
import { useServerSwitcherModel } from "../hooks/use-server-switcher-model";
import { ADMIN_SIDEBAR_ID } from "./shell-ids";

const NAV_ITEMS = [
  { view: "overview", label: "Overview", icon: "dashboard" },
  { view: "identity", label: "Identity", icon: "fingerprint" },
  { view: "assets", label: "Assets", icon: "deployed_code" },
  { view: "fancy", label: "Fancy Menu", icon: "auto_awesome" },
  { view: "servers", label: "Servers", icon: "dns" },
  { view: "invites", label: "Invites", icon: "person_add" },
  { view: "system", label: "System", icon: "admin_panel_settings" },
  { view: "launcher", label: "Launcher", icon: "rocket_launch" },
] as const;

const STAT_ITEMS = [
  { key: "mods", icon: "extension", label: "Mods" },
  { key: "resources", icon: "texture", label: "Resources" },
  { key: "shaders", icon: "blur_on", label: "Shaders" },
] as const;

type SidebarProps = {
  /** Drawer state below the lg breakpoint; the sidebar is always shown from lg up. */
  open: boolean;
  onClose: () => void;
};

export const Sidebar = memo(function Sidebar({ open, onClose }: SidebarProps) {
  const {
    view,
    setView,
    rail,
    modCount,
    resourceCount,
    shaderCount,
    hasPendingPublish,
    isBootstrapping,
    logout,
  } = useAdminStoreSelector((store) => ({
    view: store.view,
    setView: store.setView,
    rail: store.rail,
    modCount: store.selectedMods.length,
    resourceCount: store.selectedResources.length,
    shaderCount: store.selectedShaders.length,
    hasPendingPublish: store.hasPendingPublish,
    isBootstrapping: store.isBusy.bootstrap,
    logout: store.logout,
  }));
  const serverSwitcher = useServerSwitcherModel({ view });

  const counts: Record<string, number> = {
    mods: modCount,
    resources: resourceCount,
    shaders: shaderCount,
  };

  return (
    <aside
      id={ADMIN_SIDEBAR_ID}
      aria-label="Admin navigation"
      className={[
        "border border-[var(--color-line)] bg-[var(--color-bg-surface)] p-5 grid gap-6 min-h-0 content-start lg:grid-rows-[auto_auto_1fr_auto] lg:overflow-hidden",
        // Below lg: off-canvas drawer. `invisible` keeps it out of the tab order while closed.
        "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:w-[280px] max-lg:max-w-[85vw] max-lg:rounded-r-[var(--radius-xl)] max-lg:border-l-0 max-lg:bg-[var(--color-bg-base)] max-lg:overflow-y-auto max-lg:transition-[transform,visibility] max-lg:duration-200 max-lg:ease-out",
        open
          ? "max-lg:translate-x-0"
          : "max-lg:-translate-x-full max-lg:invisible",
        "lg:h-full lg:rounded-[var(--radius-xl)] lg:backdrop-blur-[var(--blur-glass)] lg:animate-[fadeIn_0.3s_cubic-bezier(0.22,1,0.36,1)]",
      ].join(" ")}
    >
      {/* ── Brand ── */}
      <div className="flex items-center gap-3 pb-4 border-b border-[var(--color-line)]">
        <div className="relative shrink-0">
          <div className="absolute -inset-1.5 rounded-xl bg-[var(--color-brand-primary)]/15 blur-lg" />
          <MineRelayLogo size={34} className="relative" />
        </div>
        <div className="grid gap-0.5 min-w-0">
          <h1 className="m-0 text-sm font-bold text-[var(--color-text-primary)] leading-tight truncate">
            MineRelay
          </h1>
          <span className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-[var(--color-text-muted)] font-medium leading-tight">
            Admin Panel
          </span>
        </div>
        <button
          type="button"
          className="lg:hidden ml-auto size-11 -mr-2 grid place-items-center rounded-[var(--radius-md)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card-hover)] hover:text-[var(--color-text-primary)] transition-colors"
          aria-label="Close navigation"
          onClick={onClose}
        >
          <span
            className="material-symbols-outlined text-[22px]"
            aria-hidden="true"
          >
            close
          </span>
        </button>
      </div>

      {/* ── Server Switcher ── */}
      <div className="grid gap-2 pb-4 border-b border-[var(--color-line)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[16px] text-[var(--color-text-muted)]"
            >
              dns
            </span>
            <span className={ui.dataLabel}>Active Server</span>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => serverSwitcher.setIsCreateOpen(true)}
          >
            New
          </Button>
        </div>
        <Select
          name="activeServer"
          value={serverSwitcher.activeServerSlug ?? ""}
          disabled={
            serverSwitcher.isBusy.loading ||
            serverSwitcher.isBusy.switching ||
            !serverSwitcher.hasAdminServers
          }
          options={
            !serverSwitcher.hasAdminServers
              ? [
                  {
                    value: "",
                    label: serverSwitcher.isBusy.loading
                      ? "Loading servers…"
                      : "No admin servers available",
                  },
                ]
              : serverSwitcher.servers.map((server) => ({
                  value: server.slug || "",
                  label: `${server.name} (${server.role ?? "read-only"})`,
                }))
          }
          onChange={(event) => {
            void serverSwitcher.switchServer(event.target.value);
          }}
        />
        {serverSwitcher.error ? (
          <span className="text-[0.72rem] text-[var(--color-danger-soft-text)] leading-snug">
            {serverSwitcher.error}
          </span>
        ) : null}
      </div>

      {/* ── Navigation ── */}
      <nav
        className="grid content-start gap-1 lg:overflow-y-auto pr-1 lg:min-h-0 [scrollbar-width:thin] [scrollbar-color:var(--color-line-strong)_transparent] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[var(--color-line-strong)] [&::-webkit-scrollbar-thumb]:rounded-full"
        aria-label="Sections"
      >
        {NAV_ITEMS.map((item) => {
          const active = view === item.view;
          return (
            <button
              key={item.view}
              className={[
                "group relative flex items-center gap-3 w-full rounded-[var(--radius-md)] px-3 py-2.5 text-[0.85rem] font-medium text-left cursor-pointer transition-all duration-150 ease-out border",
                active
                  ? "bg-[var(--color-brand-indigo-bg)] border-[color:var(--color-brand-indigo-border)] text-white font-semibold"
                  : "border-transparent bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card-hover)] hover:text-white",
                "before:absolute before:left-0 before:top-1/4 before:bottom-1/4 before:w-[3px] before:rounded-r before:bg-[var(--color-brand-primary)] before:transition-transform before:duration-150",
                active
                  ? "before:scale-y-100"
                  : "before:scale-y-0 hover:before:scale-y-50",
              ].join(" ")}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => {
                setView(item.view);
                onClose();
              }}
            >
              <span
                aria-hidden="true"
                className={[
                  "material-symbols-outlined text-[20px] transition-colors duration-150",
                  active
                    ? "text-[var(--color-brand-accent)]"
                    : "text-[var(--color-text-muted)] group-hover:text-[var(--color-brand-accent)]",
                ].join(" ")}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── Runtime Stats ── */}
      <div className="grid gap-2">
        {isBootstrapping ? (
          <>
            {/* Version skeleton */}
            <div className="bg-black/20 border border-[var(--color-line)] rounded-[var(--radius-md)] p-3 grid gap-2">
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded bg-white/[0.06] animate-pulse shrink-0" />
                <div className="h-3.5 w-24 rounded bg-white/[0.06] animate-pulse" />
              </div>
              <div className="h-px bg-[var(--color-line)]" />
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded bg-white/[0.06] animate-pulse shrink-0" />
                <div className="h-3.5 w-28 rounded bg-white/[0.06] animate-pulse" />
              </div>
            </div>
            {/* Asset counts skeleton */}
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-black/20 border border-[var(--color-line)] rounded-[var(--radius-sm)] py-2 px-1 grid place-items-center gap-1"
                >
                  <div className="w-4 h-4 rounded bg-white/[0.06] animate-pulse" />
                  <div className="w-5 h-3.5 rounded bg-white/[0.06] animate-pulse" />
                  <div className="w-10 h-2 rounded bg-white/[0.06] animate-pulse" />
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            {/* Version info */}
            <div className="bg-black/20 border border-[var(--color-line)] rounded-[var(--radius-md)] p-3 grid gap-2">
              <div className="flex items-center gap-2 text-[0.78rem]">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[14px] text-[var(--color-text-muted)]"
                >
                  sports_esports
                </span>
                <span className="text-[var(--color-text-primary)] font-mono font-medium">
                  {rail.minecraft}
                </span>
              </div>
              <div className="h-px bg-[var(--color-line)]" />
              <div className="flex items-center gap-2 text-[0.78rem]">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[14px] text-[var(--color-text-muted)]"
                >
                  memory
                </span>
                <span className="text-[var(--color-text-primary)] font-mono font-medium">
                  {rail.fabric}
                </span>
              </div>
            </div>

            {/* Asset counts */}
            <div className="grid grid-cols-3 gap-1.5">
              {STAT_ITEMS.map((s) => (
                <div
                  key={s.key}
                  className="bg-black/20 border border-[var(--color-line)] rounded-[var(--radius-sm)] py-2 px-1 grid place-items-center gap-0.5 overflow-hidden"
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[16px] text-[var(--color-text-muted)]"
                  >
                    {s.icon}
                  </span>
                  <span className="text-[0.8rem] font-semibold text-[var(--color-text-primary)] leading-none">
                    {counts[s.key]}
                  </span>
                  <span className="text-[0.7rem] text-[var(--color-text-muted)] uppercase tracking-tight leading-none truncate max-w-full">
                    {s.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Pending publish warning */}
            {hasPendingPublish && (
              <div className="flex items-center gap-2 text-[0.78rem] font-semibold rounded-[var(--radius-sm)] px-3 py-2 bg-[var(--color-warning-bg)] border border-[var(--color-warning-border)] text-[var(--color-warning-bright)]">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[16px]"
                >
                  publish
                </span>
                Requires Publish
              </div>
            )}
          </>
        )}

        {/* The top bar hides log out on small screens; it lives in the drawer there. */}
        <button
          type="button"
          className="lg:hidden flex items-center justify-center gap-2 rounded-[var(--radius-sm)] px-3 py-2.5 text-[0.85rem] font-semibold cursor-pointer border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger-soft-text)] hover:text-[var(--color-danger-soft-text-hover)]"
          onClick={() => {
            onClose();
            void logout();
          }}
        >
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[18px]"
          >
            logout
          </span>
          Log out
        </button>
      </div>

      {/* ── Create Server Modal ── */}
      {serverSwitcher.isCreateOpen ? (
        <Modal onClose={() => serverSwitcher.setIsCreateOpen(false)}>
          <ModalHeader
            title="Create Server"
            subtitle="New tenant server"
            onClose={() => serverSwitcher.setIsCreateOpen(false)}
          />
          <div className="p-5 grid gap-4">
            <TextInput
              name="createServerName"
              label="Server Name"
              placeholder="My SMP"
              value={serverSwitcher.createForm.name}
              onChange={(event) => {
                const value = event.currentTarget.value;
                serverSwitcher.setCreateForm((current) => ({
                  ...current,
                  name: value,
                }));
              }}
            />
            <TextInput
              name="createServerAddress"
              label="Server Address"
              placeholder="play.example.com:25565"
              value={serverSwitcher.createForm.address}
              onChange={(event) => {
                const value = event.currentTarget.value;
                serverSwitcher.setCreateForm((current) => ({
                  ...current,
                  address: value,
                }));
              }}
            />
            <TextInput
              name="createServerSlug"
              label="Slug (optional)"
              placeholder="my-smp"
              value={serverSwitcher.createForm.slug}
              onChange={(event) => {
                const value = event.currentTarget.value;
                serverSwitcher.setCreateForm((current) => ({
                  ...current,
                  slug: value,
                }));
              }}
            />
            <span className="text-[0.72rem] text-[var(--color-text-muted)]">
              Default account server limit is 5 managed servers.
            </span>
          </div>
          <div className="p-4 border-t border-[var(--color-line)] flex items-center justify-end gap-3 bg-black/10">
            <Button
              variant="flat"
              size="md"
              onClick={() => serverSwitcher.setIsCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={serverSwitcher.isBusy.creating}
              onClick={() => void serverSwitcher.createServer()}
            >
              {serverSwitcher.isBusy.creating ? "Creating..." : "Create Server"}
            </Button>
          </div>
        </Modal>
      ) : null}
    </aside>
  );
});
