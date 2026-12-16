"use client";

export const ExternalLinkIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    width="13"
    height="13"
  >
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" />
  </svg>
);

export function UiIcon({
  name,
  className,
}: {
  name:
    | "search"
    | "trending_up"
    | "explore"
    | "info"
    | "extension"
    | "check_circle"
    | "open_in_new"
    | "sync"
    | "grid_view"
    | "view_list"
    | "package_2";
  className?: string;
}) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "search") {
    return (
      <svg {...common}>
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    );
  }
  if (name === "trending_up") {
    return (
      <svg {...common}>
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
      </svg>
    );
  }
  if (name === "explore") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <polygon points="10 10 16 8 14 14 8 16 10 10" />
      </svg>
    );
  }
  if (name === "info") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="10" x2="12" y2="16" />
        <line x1="12" y1="7" x2="12.01" y2="7" />
      </svg>
    );
  }
  if (name === "extension") {
    return (
      <svg {...common}>
        <path d="M20 12h-2a2 2 0 1 0-2-2V8a2 2 0 1 0-4 0v2a2 2 0 1 0-2 2H8a2 2 0 1 0 0 4h2v2a2 2 0 1 0 4 0v-2h2a2 2 0 1 0 0-4z" />
      </svg>
    );
  }
  if (name === "check_circle") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <polyline points="9 12 11 14 15 10" />
      </svg>
    );
  }
  if (name === "open_in_new") {
    return (
      <svg {...common}>
        <path d="M14 3h7v7" />
        <path d="M10 14L21 3" />
        <path d="M21 14v7h-7" />
        <path d="M3 10V3h7" />
      </svg>
    );
  }
  if (name === "sync") {
    return (
      <svg {...common}>
        <path d="M21 12a9 9 0 0 0-15.5-6.36" />
        <polyline points="3 4 6 4 6 7" />
        <path d="M3 12a9 9 0 0 0 15.5 6.36" />
        <polyline points="18 20 18 17 21 17" />
      </svg>
    );
  }
  if (name === "grid_view") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
      </svg>
    );
  }
  if (name === "view_list") {
    return (
      <svg {...common}>
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <line x1="3" y1="6" x2="3.01" y2="6" />
        <line x1="3" y1="12" x2="3.01" y2="12" />
        <line x1="3" y1="18" x2="3.01" y2="18" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="4" y="6" width="16" height="12" rx="2" />
      <path d="M9 6V4h6v2" />
    </svg>
  );
}
