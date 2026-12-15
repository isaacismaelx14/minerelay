import { lazy, Suspense } from "react";
import type { useAppCore } from "../hooks/useAppCore";
import { formatTime } from "../utils";
import { Button } from "@minerelay/ui";
import { WorkspaceNav } from "./WorkspaceNav";
import { blockClass, subtitleClass } from "./desktop-workspace-pages/styles";

const OverviewPage = lazy(() =>
  import("./desktop-workspace-pages/OverviewPage").then((m) => ({
    default: m.OverviewPage,
  })),
);
const SourcePathsPage = lazy(() =>
  import("./desktop-workspace-pages/SourcePathsPage").then((m) => ({
    default: m.SourcePathsPage,
  })),
);
const CatalogPage = lazy(() =>
  import("./desktop-workspace-pages/CatalogPage").then((m) => ({
    default: m.CatalogPage,
  })),
);
const ActivityPage = lazy(() =>
  import("./desktop-workspace-pages/ActivityPage").then((m) => ({
    default: m.ActivityPage,
  })),
);

export function DesktopWorkspace({
  core,
}: {
  core: ReturnType<typeof useAppCore>;
}) {
  const {
    APP_NAME,
    SERVER_ID,
    catalog,
    sessionStatus,
    activeView,
    setActiveView,
    lastCheckAt,
    nextCheckAt,
    versionReadiness,
    launcherUpdate,
    launcherAppVersion,
    launcherStreamStatus,
    canRenderLogo,
    markLogoAsBroken,
    returnToMainWindow,
    sourceLabel,
    isActionBusy,
  } = core;

  const renderWorkspace = () => {
    if (activeView === "sourcePaths") {
      return <SourcePathsPage core={core} />;
    }

    if (activeView === "catalog") {
      return <CatalogPage core={core} />;
    }

    if (activeView === "activity") {
      return <ActivityPage core={core} />;
    }

    return <OverviewPage core={core} />;
  };

  return (
    <main className="grid h-screen animate-[fadeIn_0.3s_cubic-bezier(0.34,1.56,0.64,1)] grid-cols-[280px_minmax(0,1fr)] gap-6 overflow-hidden p-6 max-[1280px]:grid-cols-[240px_minmax(0,1fr)] max-[1080px]:grid-cols-[80px_minmax(0,1fr)] max-[1080px]:gap-4.5 max-[1080px]:p-4.5">
      <aside className="border-line bg-bg-surface relative grid grid-rows-[auto_1fr_auto] gap-6 overflow-hidden rounded-xl border p-6 shadow-[0_4px_30px_var(--color-surface-deep-10)] backdrop-blur-[16px] before:absolute before:top-0 before:right-0 before:left-0 before:h-px before:bg-[linear-gradient(90deg,transparent,var(--color-line-hover),transparent)] max-[1080px]:items-center max-[1080px]:px-3 max-[1080px]:py-4.5">
        <div className="border-b-line grid gap-1.5 border-b pb-4.5 max-[1080px]:flex max-[1080px]:h-12 max-[1080px]:items-center max-[1080px]:justify-center max-[1080px]:border-none max-[1080px]:p-0">
          <p className="text-brand-accent font-mono text-xs font-medium tracking-widest uppercase max-[1080px]:hidden">
            Desktop Sync Console
          </p>
          <h1 className="bg-[linear-gradient(135deg,#fff,#a5b4fc)] bg-clip-text text-[1.4rem] font-bold tracking-[-0.02em] text-transparent max-[1080px]:hidden">
            {APP_NAME}
          </h1>
          <p className={`${subtitleClass} max-[1080px]:hidden`}>
            Source: {sourceLabel}
          </p>
          <span className="hidden bg-[linear-gradient(135deg,var(--color-brand-primary),var(--color-brand-accent))] bg-clip-text text-[1.6rem] font-extrabold text-transparent max-[1080px]:inline">
            M
          </span>
        </div>

        <WorkspaceNav activeView={activeView} onSelect={setActiveView} />

        <section className="border-t-line grid gap-2 border-t pt-6 text-[0.85rem] max-[1080px]:hidden">
          <p className={subtitleClass}>Last check: {formatTime(lastCheckAt)}</p>
          <p className={subtitleClass}>Next check: {formatTime(nextCheckAt)}</p>
          <p className={subtitleClass}>
            Runtime:{" "}
            {versionReadiness?.foundInMinecraftRootDir
              ? "configured"
              : "pending"}
          </p>
          <p className={subtitleClass}>
            Lock drift: {catalog?.hasUpdates ? "detected" : "none"}
          </p>
          <p className={subtitleClass}>
            App update:{" "}
            {launcherUpdate?.available
              ? `v${launcherUpdate.latestVersion ?? "new"} ready`
              : "none"}
          </p>
          <p className={subtitleClass}>
            Launcher version: v{launcherAppVersion ?? "--"}
          </p>
          <p className={subtitleClass}>
            Session: {sessionStatus.phase.replaceAll("_", " ")}
          </p>
          {sessionStatus.liveMinecraftDir ? (
            <p className={subtitleClass}>
              Playing dir: {sessionStatus.liveMinecraftDir}
            </p>
          ) : null}
        </section>
      </aside>

      <section className="border-line bg-bg-surface [&::-webkit-scrollbar-thumb:hover]:bg-text-muted relative grid h-full grid-rows-[auto_1fr_auto] gap-6 overflow-x-hidden overflow-y-auto rounded-xl border p-8 shadow-[0_4px_30px_var(--color-surface-deep-10)] backdrop-blur-[16px] [scrollbar-color:var(--color-line-strong)_transparent] [scrollbar-width:thin] before:pointer-events-none before:absolute before:top-0 before:right-0 before:h-75 before:w-75 before:bg-[radial-gradient(circle,var(--color-brand-primary-ring),transparent_70%)] before:opacity-20 before:blur-2xl max-[1280px]:p-6 max-[1080px]:p-4.5 [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-thumb]:rounded-[10px] [&::-webkit-scrollbar-thumb]:border-[3px] [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-(--color-line-strong) [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-track]:my-4 [&::-webkit-scrollbar-track]:bg-transparent">
        <header className="border-b-line flex animate-[slideIn_0.3s_cubic-bezier(0.34,1.56,0.64,1)] items-center justify-between gap-6 border-b pb-6 max-[1080px]:flex-col max-[1080px]:items-stretch">
          <div className="flex items-center gap-5">
            <div className="relative">
              {canRenderLogo ? (
                <img
                  className="bg-bg-card relative z-10 h-14 w-14 rounded-2xl border border-(--color-line-strong) object-cover shadow-[0_4px_12px_var(--color-surface-deep-30)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-105 hover:-rotate-2 max-[1080px]:h-10 max-[1080px]:w-10 max-[1080px]:rounded-xl"
                  src={catalog?.logoUrl}
                  alt={`${catalog?.serverName ?? SERVER_ID} logo`}
                  onError={() => markLogoAsBroken(catalog?.logoUrl)}
                />
              ) : (
                <img
                  className="bg-bg-card relative z-10 h-14 w-14 rounded-2xl border border-(--color-line-strong) object-cover shadow-[0_4px_12px_var(--color-surface-deep-30)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-105 hover:-rotate-2 max-[1080px]:h-10 max-[1080px]:w-10 max-[1080px]:rounded-xl"
                  src="/minerelay-logo.svg"
                  alt={`${APP_NAME} logo`}
                />
              )}
              <div className="bg-brand-primary absolute -inset-1 z-0 rounded-lg opacity-20 blur-md" />
            </div>
            <div className="grid gap-0.5">
              <div className="flex items-center gap-2">
                <span className="text-brand-accent font-mono text-[0.75rem] font-semibold tracking-[0.15em] uppercase">
                  MineRelay
                </span>
                <span className="bg-text-muted h-1 w-1 rounded-full" />
                <span
                  className={`inline-flex items-center gap-1.5 text-[0.75rem] font-medium ${
                    launcherStreamStatus === "connected"
                      ? "text-(--color-success)"
                      : launcherStreamStatus === "retrying"
                        ? "text-warning"
                        : "text-text-muted"
                  }`}
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      launcherStreamStatus === "connected"
                        ? "bg-(--color-success) shadow-[0_0_6px_var(--color-success)]"
                        : launcherStreamStatus === "retrying"
                          ? "bg-warning animate-pulse"
                          : "bg-text-muted"
                    }`}
                  />
                  {launcherStreamStatus === "connected"
                    ? "Connected"
                    : launcherStreamStatus === "retrying"
                      ? "Reconnecting"
                      : "Disconnected"}
                </span>
              </div>
              <h2 className="bg-[linear-gradient(to_right,#fff_30%,#a5b4fc)] bg-clip-text text-[1.7rem] leading-[1.2] font-bold tracking-[-0.01em] text-transparent max-[1080px]:text-[1.3rem]">
                {catalog?.serverName ?? `Server ${SERVER_ID}`}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="border-line text-text-secondary bg-surface-soft-hover rounded-full border px-2.5 py-0.5 font-mono text-[0.75rem]">
                  v{launcherAppVersion ?? "--"}
                </span>
                <span className="border-line text-text-secondary bg-surface-soft-hover rounded-full border px-2.5 py-0.5 font-mono text-[0.75rem]">
                  {catalog?.loader ?? "fabric"} {catalog?.loaderVersion ?? "--"}
                </span>
                <span className="border-line text-text-secondary bg-surface-soft-hover rounded-full border px-2.5 py-0.5 font-mono text-[0.75rem]">
                  MC {catalog?.minecraftVersion ?? "--"}
                </span>
              </div>
              {sessionStatus.phase === "playing" ? (
                <p className="mt-1 flex items-center gap-1.5 text-[0.85rem] font-medium text-(--color-success)">
                  <span className="inline-block h-2 w-2 animate-[pulseGlow_2s_infinite] rounded-full bg-(--color-success) shadow-[0_0_8px_var(--color-success)]" />
                  Playing in{" "}
                  {sessionStatus.liveMinecraftDir ?? "Minecraft directory"}
                </p>
              ) : null}
            </div>
          </div>
          <Button
            variant="ghost"
            onClick={() => void returnToMainWindow()}
            disabled={isActionBusy("window:returnMain")}
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            {isActionBusy("window:returnMain")
              ? "Opening..."
              : "Back to Launcher"}
          </Button>
        </header>

        <Suspense
          fallback={
            <div className={blockClass}>
              <h2 className="text-[1.4rem] font-semibold tracking-[0.01em] text-white">
                Loading View
              </h2>
              <p className={subtitleClass}>Preparing workspace section...</p>
            </div>
          }
        >
          {renderWorkspace()}
        </Suspense>
      </section>
    </main>
  );
}
