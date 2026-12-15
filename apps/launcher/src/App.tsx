import { lazy, Suspense } from "react";
import { ToastProvider } from "@minerelay/ui";
import { AppContextMenu, ConnectionBadge } from "./components/AppOverlays";
import { SyncAnnouncer } from "./components/SyncAnnouncer";
import { ToastContainer } from "./components/ToastContainer";
import { CloseModal } from "./components/CloseModal";
import { CompactWindow } from "./components/CompactWindow";
import { useAppCore } from "./hooks/useAppCore";

const SetupWizard = lazy(() =>
  import("./components/SetupWizard").then((m) => ({ default: m.SetupWizard })),
);
const DesktopWorkspace = lazy(() =>
  import("./components/DesktopWorkspace").then((m) => ({
    default: m.DesktopWorkspace,
  })),
);

export default function App() {
  const core = useAppCore();
  const {
    isCompactWindow,
    isSetupWindow,
    wizardActive,
    toasts,
    APP_NAME,
    isApiSourceMode,
    launcherStreamStatus,
    launcherStreamRetryCount,
    launcherStreamRetryCountdownSec,
    retryLauncherServerStreamNow,
    contextMenu,
    handleContextMenuRefresh,
    closeModalOpen,
    closeModalVariant,
    handleCloseModalQuit,
    handleCloseModalKeepInBackground,
    handleCloseModalCancel,
    isSyncing,
    sync,
    progressPercent,
    syncHasUnknownTotal,
  } = core;

  const overlays = (
    <>
      <SyncAnnouncer
        isSyncing={isSyncing}
        phase={sync.phase}
        percent={progressPercent}
        unknownTotal={syncHasUnknownTotal}
      />
      {isApiSourceMode && launcherStreamStatus !== "connected" ? (
        <ConnectionBadge
          status={launcherStreamStatus}
          retryCount={launcherStreamRetryCount}
          retryCountdownSec={launcherStreamRetryCountdownSec}
          onRetry={() => retryLauncherServerStreamNow()}
        />
      ) : null}
      <ToastContainer toasts={toasts} />
      {contextMenu ? (
        <AppContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onRefresh={() => handleContextMenuRefresh()}
        />
      ) : null}
      {closeModalOpen ? (
        <CloseModal
          variant={closeModalVariant}
          onQuit={handleCloseModalQuit}
          onKeepInBackground={handleCloseModalKeepInBackground}
          onCancel={handleCloseModalCancel}
        />
      ) : null}
    </>
  );

  if (isCompactWindow) {
    return (
      <ToastProvider>
        <CompactWindow core={core} />
        {overlays}
      </ToastProvider>
    );
  }

  if (isSetupWindow && wizardActive) {
    return (
      <ToastProvider>
        <main className="flex h-screen min-h-0 flex-col overflow-y-auto bg-[radial-gradient(circle_at_top_left,var(--color-brand-primary-ring),transparent_42%),radial-gradient(circle_at_bottom_right,var(--color-brand-secondary),transparent_48%),var(--color-bg-base)] px-4 py-5">
          <div className="my-auto grid w-full content-start gap-4">
            <header className="mx-auto grid w-full max-w-3xl shrink-0 gap-2 text-center">
              <p className="text-brand-accent m-0 font-mono text-[0.75rem] font-medium tracking-widest uppercase">
                First-time setup
              </p>
              <h1 className="from-brand-primary to-brand-secondary m-0 bg-linear-to-r bg-clip-text text-[clamp(1.8rem,4vw,2.8rem)] leading-[1.1] font-bold tracking-[-0.02em] text-transparent">
                {APP_NAME}
              </h1>
              <p className="text-text-secondary m-0 text-[0.9rem] leading-normal">
                Complete onboarding to continue.
              </p>
            </header>

            <Suspense>
              <SetupWizard core={core} />
            </Suspense>
          </div>

          {overlays}
        </main>
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <Suspense>
        <DesktopWorkspace core={core} />
      </Suspense>
      {overlays}
    </ToastProvider>
  );
}
