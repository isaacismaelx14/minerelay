import type { ReactElement } from "react";

import type { StatusMessage as StatusMessageState } from "@/admin/shared/domain/admin-form";

import { statusClass } from "./status";

type StatusMessageProps = {
  status: StatusMessageState;
  className?: string;
};

/**
 * The live region stays mounted even when empty so screen readers announce
 * messages that appear later; only the visible banner is conditional.
 */
export function StatusMessage({
  status,
  className,
}: StatusMessageProps): ReactElement {
  const text = status.text.trim();

  return (
    <div role="status" aria-live="polite" className={className}>
      {text ? <div className={statusClass(status.tone)}>{text}</div> : null}
    </div>
  );
}
