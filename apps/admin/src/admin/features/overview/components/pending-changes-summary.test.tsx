import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PendingChangesSummary } from "./pending-changes-summary";

const countFor = (label: string) => {
  const term = screen.getByText(label, { selector: "dt" });
  const row = term.closest("div");
  if (!row) throw new Error(`No row for ${label}`);
  return within(row).getByRole("definition").textContent;
};

describe("PendingChangesSummary", () => {
  it("reports up to date when nothing is added, removed or updated", () => {
    render(
      <PendingChangesSummary
        stats={{ add: 0, remove: 0, update: 0, keep: 4 }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Mod changes since last publish" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Up to date")).toBeInTheDocument();
    expect(countFor("Unchanged")).toBe("4");
  });

  it("counts pending changes, excluding unchanged mods", () => {
    render(
      <PendingChangesSummary
        stats={{ add: 2, remove: 1, update: 0, keep: 4 }}
      />,
    );

    expect(screen.getByText("3 pending")).toBeInTheDocument();
    expect(countFor("Added")).toBe("2");
    expect(countFor("Removed")).toBe("1");
    expect(countFor("Updated")).toBe("0");
  });

  it("never renders placeholder copy", () => {
    render(
      <PendingChangesSummary
        stats={{ add: 0, remove: 0, update: 0, keep: 0 }}
      />,
    );

    expect(screen.queryByText(/metric surface/i)).not.toBeInTheDocument();
  });
});
