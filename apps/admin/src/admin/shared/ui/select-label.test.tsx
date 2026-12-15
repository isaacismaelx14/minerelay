import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Select } from "@minerelay/ui";

describe("shared Select", () => {
  it("accepts an accessible name when there is no visible label", () => {
    render(
      <Select
        name="launcher"
        ariaLabel="Launcher application"
        value="a"
        options={[{ value: "a", label: "Official" }]}
        onChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("combobox", { name: "Launcher application" }),
    ).toBeInTheDocument();
  });
});
