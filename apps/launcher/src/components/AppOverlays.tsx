type DisconnectedStatus = "retrying" | "disconnected";

export function ConnectionBadge({
  status,
  retryCount,
  retryCountdownSec,
  onRetry,
}: {
  status: DisconnectedStatus;
  retryCount: number;
  retryCountdownSec: number;
  onRetry: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="border-danger-border-strong bg-bg-card-strong fixed bottom-4 left-4 z-[1200] inline-flex max-w-[min(420px,calc(100vw-32px))] items-center gap-2 rounded-full border px-3 py-2 shadow-[0_8px_30px_var(--color-shadow-lg)] backdrop-blur-md"
    >
      <span
        aria-hidden="true"
        className="bg-danger-bright size-2 shrink-0 rounded-full"
      />
      <span className="text-danger-soft-text truncate text-xs leading-tight">
        {status === "retrying"
          ? `Lost connection · retrying in ${retryCountdownSec}s (${retryCount}/3)`
          : "Lost connection · auto retry stopped"}
      </span>
      {status === "disconnected" ? (
        <button
          type="button"
          className="border-danger-border-emphasis bg-danger-bg text-danger-soft-text hover:bg-danger-bg-strong hover:text-danger-soft-text-hover shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold"
          onClick={onRetry}
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function AppContextMenu({
  x,
  y,
  onRefresh,
}: {
  x: number;
  y: number;
  onRefresh: () => void;
}) {
  return (
    <div
      role="menu"
      data-app-context-menu=""
      className="border-line-strong bg-bg-card-strong fixed z-[2000] min-w-40 overflow-hidden rounded-[var(--radius-md)] border py-1 shadow-[0_12px_30px_var(--color-shadow-lg)] backdrop-blur-md"
      style={{ left: `${x}px`, top: `${y}px` }}
    >
      <button
        type="button"
        role="menuitem"
        autoFocus
        className="text-text-primary hover:bg-surface-subtle-hover focus-visible:bg-surface-subtle-hover block w-full cursor-pointer border-0 bg-transparent px-3.5 py-2.5 text-left text-sm"
        onClick={onRefresh}
      >
        Refresh
      </button>
    </div>
  );
}
