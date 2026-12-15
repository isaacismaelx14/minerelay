import type { ReactElement } from "react";

type PendingChangeStats = {
  add: number;
  remove: number;
  update: number;
  keep: number;
};

type PendingChangesSummaryProps = {
  stats: PendingChangeStats;
};

const ROWS = [
  { key: "add", label: "Added", dot: "bg-[var(--color-success-bright)]" },
  { key: "remove", label: "Removed", dot: "bg-[var(--color-danger-bright)]" },
  { key: "update", label: "Updated", dot: "bg-[var(--color-warning-bright)]" },
  { key: "keep", label: "Unchanged", dot: "bg-[var(--color-text-muted)]" },
] as const;

const HEADING_ID = "pending-changes-heading";

export function PendingChangesSummary({
  stats,
}: PendingChangesSummaryProps): ReactElement {
  const pending = stats.add + stats.remove + stats.update;

  return (
    <section
      aria-labelledby={HEADING_ID}
      className="rounded-[var(--radius-lg)] border border-[var(--color-line)] bg-[var(--color-bg-card-strong)] p-5 md:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id={HEADING_ID}
          className="m-0 text-base font-semibold text-[var(--color-text-primary)]"
        >
          Mod changes since last publish
        </h2>
        <p
          className={[
            "m-0 text-sm font-medium",
            pending > 0
              ? "text-[var(--color-warning-bright)]"
              : "text-[var(--color-text-secondary)]",
          ].join(" ")}
        >
          {pending > 0 ? `${pending} pending` : "Up to date"}
        </p>
      </div>

      <dl className="m-0 mt-5 grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-[var(--radius-md)] bg-[var(--color-line)]">
        {ROWS.map((row) => {
          const count = stats[row.key];
          const isActive = count > 0 && row.key !== "keep";
          return (
            <div
              key={row.key}
              className="flex flex-col gap-1 bg-[var(--color-bg-card-strong)] px-4 py-3"
            >
              <dt className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                <span
                  aria-hidden="true"
                  className={[
                    "size-1.5 rounded-full",
                    isActive ? row.dot : "bg-[var(--color-line-strong)]",
                  ].join(" ")}
                />
                {row.label}
              </dt>
              <dd
                className={[
                  "m-0 text-2xl font-semibold tabular-nums leading-tight",
                  count > 0
                    ? "text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-muted)]",
                ].join(" ")}
              >
                {count}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
