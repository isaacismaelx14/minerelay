// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DraftTextInput } from "./DraftTextInput";

afterEach(cleanup);

describe("DraftTextInput", () => {
  it("commits once on blur instead of on every keystroke", () => {
    const onCommit = vi.fn();
    render(
      <DraftTextInput aria-label="Path" value="/old" onCommit={onCommit} />,
    );
    const input = screen.getByRole("textbox", { name: "Path" });

    fireEvent.change(input, { target: { value: "/n" } });
    fireEvent.change(input, { target: { value: "/new" } });
    expect(onCommit).not.toHaveBeenCalled();

    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("/new");
  });

  it("commits on Enter", () => {
    const onCommit = vi.fn();
    render(<DraftTextInput aria-label="Path" value="" onCommit={onCommit} />);
    const input = screen.getByRole("textbox", { name: "Path" });

    fireEvent.change(input, { target: { value: "/game" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onCommit).toHaveBeenCalledWith("/game");
  });

  it("skips the commit when nothing changed", () => {
    const onCommit = vi.fn();
    render(
      <DraftTextInput aria-label="Path" value="/same" onCommit={onCommit} />,
    );

    fireEvent.blur(screen.getByRole("textbox", { name: "Path" }));

    expect(onCommit).not.toHaveBeenCalled();
  });

  it("shows a new saved value that arrives from outside", () => {
    const { rerender } = render(
      <DraftTextInput aria-label="Path" value="/a" onCommit={vi.fn()} />,
    );
    rerender(
      <DraftTextInput aria-label="Path" value="/b" onCommit={vi.fn()} />,
    );

    expect(screen.getByRole("textbox", { name: "Path" })).toHaveProperty(
      "value",
      "/b",
    );
  });
});
