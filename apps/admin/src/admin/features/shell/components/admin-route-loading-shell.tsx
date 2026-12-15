import type { ReactElement } from "react";

import { MainLoadingState } from "./main-loading-state";

function SidebarSkeleton(): ReactElement {
  return (
    <aside className="hidden lg:flex h-full rounded-[var(--radius-xl)] border border-[var(--color-line)] bg-[var(--color-bg-surface)] p-5 flex-col gap-4">
      <div className="h-10 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
      <div className="h-16 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
      <div className="h-16 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
      <div className="h-16 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
      <div className="h-16 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
    </aside>
  );
}

function TopBarSkeleton(): ReactElement {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="h-8 w-40 sm:w-56 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
      <div className="h-10 w-40 rounded-[var(--radius-md)] bg-white/[0.04] animate-pulse" />
    </div>
  );
}

export function AdminRouteLoadingShell(): ReactElement {
  return (
    <div className="flex flex-col h-dvh overflow-hidden lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8 lg:p-8">
      <SidebarSkeleton />
      <main className="flex-1 min-h-0 bg-[var(--color-bg-surface)] px-4 py-5 sm:px-6 lg:border lg:border-[var(--color-line)] lg:rounded-[var(--radius-xl)] lg:backdrop-blur-[var(--blur-glass)] lg:py-8 lg:px-10 h-full overflow-hidden grid grid-rows-[auto_1fr] gap-6 lg:gap-8">
        <TopBarSkeleton />
        <section>
          <MainLoadingState />
        </section>
      </main>
    </div>
  );
}
