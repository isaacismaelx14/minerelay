import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminShell } from "./admin-shell";

const { useAdminStoreMock } = vi.hoisted(() => ({
  useAdminStoreMock: vi.fn(),
}));

vi.mock("@/admin/shared/store/admin-store", () => ({
  useAdminStoreSelector: <S,>(selector: (store: unknown) => S): S =>
    selector(useAdminStoreMock()),
}));

vi.mock("./sidebar", () => ({
  Sidebar: ({ open, onClose }: { open: boolean; onClose: () => void }) => (
    <aside data-open={open}>
      Sidebar
      <button type="button" onClick={onClose}>
        Mock nav item
      </button>
    </aside>
  ),
}));

vi.mock("./top-bar", () => ({
  TopBar: () => <header>TopBar</header>,
}));

describe("AdminShell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders route content once bootstrap is complete", () => {
    useAdminStoreMock.mockReturnValue({
      view: "overview",
      isBusy: { bootstrap: false },
    });

    render(
      <AdminShell>
        <div>Overview route</div>
      </AdminShell>,
    );

    expect(screen.getByText("Sidebar")).toBeInTheDocument();
    expect(screen.getByText("TopBar")).toBeInTheDocument();
    expect(screen.getByText("Overview route")).toBeInTheDocument();
  });

  it("shows the loading shell while bootstrap is pending", () => {
    useAdminStoreMock.mockReturnValue({
      view: "overview",
      isBusy: { bootstrap: true },
    });

    render(
      <AdminShell>
        <div>Overview route</div>
      </AdminShell>,
    );

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText("Overview route")).not.toBeInTheDocument();
  });

  describe("mobile navigation drawer", () => {
    beforeEach(() => {
      useAdminStoreMock.mockReturnValue({
        view: "overview",
        isBusy: { bootstrap: false },
      });
    });

    const renderShell = () =>
      render(
        <AdminShell>
          <div>Overview route</div>
        </AdminShell>,
      );

    it("starts closed and opens from the menu button", () => {
      renderShell();
      const toggle = screen.getByRole("button", { name: "Open navigation" });

      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(toggle).toHaveAttribute("aria-controls", "admin-sidebar");
      expect(screen.getByText("Sidebar")).toHaveAttribute("data-open", "false");

      fireEvent.click(toggle);

      expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText("Sidebar")).toHaveAttribute("data-open", "true");
    });

    it("closes on Escape", () => {
      renderShell();
      fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));

      fireEvent.keyDown(document, { key: "Escape" });

      expect(screen.getByText("Sidebar")).toHaveAttribute("data-open", "false");
    });

    it("closes when the sidebar requests it", () => {
      renderShell();
      fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));

      fireEvent.click(screen.getByRole("button", { name: "Mock nav item" }));

      expect(screen.getByText("Sidebar")).toHaveAttribute("data-open", "false");
    });

    it("closes from the backdrop", () => {
      renderShell();
      fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));

      fireEvent.click(screen.getByTestId("admin-nav-backdrop"));

      expect(screen.getByText("Sidebar")).toHaveAttribute("data-open", "false");
    });
  });
});
