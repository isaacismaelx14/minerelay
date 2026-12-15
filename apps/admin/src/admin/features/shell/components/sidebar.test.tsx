import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Sidebar } from "./sidebar";

const logout = vi.fn();

const storeValue = {
  view: "overview",
  setView: vi.fn(),
  rail: { minecraft: "1.20.1", loader: "0.16.14" },
  selectedMods: [],
  selectedResources: [],
  selectedShaders: [],
  hasPendingPublish: false,
  isBusy: { bootstrap: false },
  logout,
};

vi.mock("@/admin/shared/store/admin-store", () => ({
  useAdminStoreSelector: <S,>(selector: (store: unknown) => S): S =>
    selector(storeValue),
}));

vi.mock("../hooks/use-server-switcher-model", () => ({
  useServerSwitcherModel: () => ({
    servers: [],
    activeServerId: "",
    switchServer: vi.fn(),
    error: "",
    isBusy: { loading: false, switching: false, creating: false },
    isCreateOpen: false,
    setIsCreateOpen: vi.fn(),
    createForm: { name: "", slug: "" },
    setCreateForm: vi.fn(),
    createServer: vi.fn(),
  }),
}));

describe("Sidebar", () => {
  it("offers log out inside the navigation drawer", () => {
    const onClose = vi.fn();
    render(<Sidebar open onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });
});
