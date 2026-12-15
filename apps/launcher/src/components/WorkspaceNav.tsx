import type { ReactNode } from "react";
import type { WorkspaceView } from "../types";

type NavView = Exclude<WorkspaceView, "onboarding">;

const NAV_ITEMS: Array<{ view: NavView; label: string; icon: ReactNode }> = [
  {
    view: "overview",
    label: "Overview",
    icon: (
      <>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
      </>
    ),
  },
  {
    view: "sourcePaths",
    label: "Source & Paths",
    icon: (
      <>
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        <line x1="12" y1="11" x2="12" y2="17" />
        <line x1="9" y1="14" x2="15" y2="14" />
      </>
    ),
  },
  {
    view: "catalog",
    label: "Catalog",
    icon: (
      <>
        <path d="M21 8V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />
        <rect x="1" y="3" width="22" height="5" />
        <line x1="10" y1="12" x2="14" y2="12" />
      </>
    ),
  },
  {
    view: "activity",
    label: "Activity",
    icon: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />,
  },
];

const baseClass =
  "group relative flex items-center gap-3 overflow-hidden rounded-[12px] border border-transparent bg-transparent px-4 py-3 text-left text-[0.95rem] font-medium text-[var(--color-text-secondary)] transition-all duration-150 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] before:absolute before:bottom-0 before:left-0 before:top-0 before:w-[3px] before:scale-y-0 before:rounded-r-[4px] before:bg-[var(--color-brand-indigo)] before:transition-transform before:duration-150 before:[transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:translate-x-1 hover:bg-[var(--color-bg-card-hover)] hover:text-white hover:before:scale-y-[0.4] max-[1080px]:h-12 max-[1080px]:w-12 max-[1080px]:justify-center max-[1080px]:p-3";

const activeClass =
  "border-brand-indigo-border bg-[linear-gradient(90deg,var(--color-brand-indigo-bg),rgba(99,102,241,0.02))] font-semibold text-white before:scale-y-100";

export function WorkspaceNav({
  activeView,
  onSelect,
}: {
  activeView: WorkspaceView;
  onSelect: (view: NavView) => void;
}) {
  return (
    <nav className="grid content-start gap-3" aria-label="Workspace sections">
      {NAV_ITEMS.map((item) => {
        const isActive = activeView === item.view;
        return (
          <button
            key={item.view}
            type="button"
            // Labels collapse to icons below 1080px; title keeps a hover hint.
            title={item.label}
            aria-current={isActive ? "page" : undefined}
            className={isActive ? `${baseClass} ${activeClass}` : baseClass}
            onClick={() => onSelect(item.view)}
          >
            <svg
              aria-hidden="true"
              className="group-hover:text-brand-accent size-4.5 shrink-0 opacity-70 transition-all duration-150 ease-in-out group-hover:scale-110 group-hover:opacity-100 max-[1080px]:h-5.5 max-[1080px]:w-5.5 max-[1080px]:opacity-90"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {item.icon}
            </svg>
            <span className="max-[1080px]:sr-only">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
