import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusMessage } from "./status-message";

describe("StatusMessage", () => {
  it("keeps an empty live region mounted when there is nothing to say", () => {
    render(<StatusMessage status={{ text: "", tone: "idle" }} />);

    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();
  });

  it("shows the message inside the live region", () => {
    render(<StatusMessage status={{ text: "Draft saved.", tone: "ok" }} />);

    expect(screen.getByRole("status")).toHaveTextContent("Draft saved.");
  });

  it("treats whitespace-only text as empty", () => {
    render(<StatusMessage status={{ text: "   ", tone: "idle" }} />);

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
