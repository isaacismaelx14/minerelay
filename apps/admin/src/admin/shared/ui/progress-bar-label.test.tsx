import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProgressBar } from "@minerelay/ui";

describe("shared ProgressBar", () => {
  it("can be given an accessible name", () => {
    render(<ProgressBar value={40} label="Mod download progress" />);

    expect(
      screen.getByRole("progressbar", { name: "Mod download progress" }),
    ).toHaveAttribute("aria-valuenow", "40");
  });
});
