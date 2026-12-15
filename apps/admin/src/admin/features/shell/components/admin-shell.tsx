"use client";

import {
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
  type ReactElement,
} from "react";

import { useAdminStoreSelector } from "@/admin/shared/store/admin-store";
import { MineRelayLogo } from "@/admin/shared/ui/minerelay-logo";

import { MainLoadingState } from "./main-loading-state";
import { Sidebar } from "./sidebar";
import { ADMIN_SIDEBAR_ID } from "./shell-ids";
import { TopBar } from "./top-bar";

export function AdminShell({ children }: PropsWithChildren): ReactElement {
  const { isBootstrapping, view } = useAdminStoreSelector((store) => ({
    isBootstrapping: store.isBusy.bootstrap,
    view: store.view,
  }));
  const [isNavOpen, setIsNavOpen] = useState(false);
  const closeNav = useCallback(() => setIsNavOpen(false), []);

  useEffect(() => {
    if (!isNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsNavOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isNavOpen]);

  return (
    <div className="flex flex-col h-dvh overflow-hidden lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8 lg:p-8">
      <div className="lg:hidden flex items-center justify-between gap-3 px-4 py-2 border-b border-[var(--color-line)] bg-[var(--color-bg-surface)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <MineRelayLogo size={28} />
          <span className="text-sm font-bold text-[var(--color-text-primary)] truncate">
            MineRelay
          </span>
        </div>
        <button
          type="button"
          className="size-11 -mr-2 grid place-items-center rounded-[var(--radius-md)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card-hover)] hover:text-[var(--color-text-primary)] transition-colors"
          aria-label="Open navigation"
          aria-expanded={isNavOpen}
          aria-controls={ADMIN_SIDEBAR_ID}
          onClick={() => setIsNavOpen(true)}
        >
          <span
            className="material-symbols-outlined text-[24px]"
            aria-hidden="true"
          >
            menu
          </span>
        </button>
      </div>

      <div
        data-testid="admin-nav-backdrop"
        aria-hidden="true"
        className={[
          "lg:hidden fixed inset-0 z-40 bg-black/60 transition-opacity duration-200 ease-out",
          isNavOpen ? "opacity-100" : "opacity-0 pointer-events-none",
        ].join(" ")}
        onClick={closeNav}
      />

      <Sidebar open={isNavOpen} onClose={closeNav} />

      <main className="flex-1 min-h-0 bg-[var(--color-bg-surface)] px-4 py-5 sm:px-6 lg:border lg:border-[var(--color-line)] lg:rounded-[var(--radius-xl)] lg:backdrop-blur-[var(--blur-glass)] lg:py-8 lg:px-10 h-full overflow-y-auto overflow-x-hidden grid grid-rows-[auto_1fr] content-start gap-6 lg:gap-8 relative [scrollbar-width:thin] [scrollbar-color:var(--color-line-strong)_transparent] [&::-webkit-scrollbar]:w-[12px] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-track]:my-[16px] [&::-webkit-scrollbar-thumb]:bg-[var(--color-line-strong)] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-[4px] [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:rounded-[10px]">
        <TopBar />
        <section key={view}>
          {isBootstrapping ? <MainLoadingState view={view} /> : children}
        </section>
      </main>
    </div>
  );
}
