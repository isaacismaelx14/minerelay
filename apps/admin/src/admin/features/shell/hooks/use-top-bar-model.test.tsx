import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useTopBarModel } from "./use-top-bar-model";

const storeValue = {
  exaroton: { connected: false },
  hasPendingPublish: true,
  publishBlockReason: "",
  hasSavedDraft: false,
  isBusy: { publish: false },
  logout: vi.fn(),
  statuses: { publish: { text: "", tone: "idle" } },
  form: { serverName: "Should not leak" },
};

vi.mock("@/admin/shared/store/admin-store", () => ({
  useAdminStoreSelector: <S,>(selector: (store: unknown) => S): S =>
    selector(storeValue),
  useAdminStoreGetter: () => () => storeValue,
}));

describe("useTopBarModel", () => {
  it("exposes only the state the top bar renders, plus its actions", () => {
    const { result } = renderHook(() => useTopBarModel());

    expect(result.current.hasPendingPublish).toBe(true);
    expect(result.current.statuses).toBe(storeValue.statuses);
    expect(result.current.logout).toBe(storeValue.logout);
    expect(result.current).not.toHaveProperty("form");
    expect(typeof result.current.saveDraft).toBe("function");
    expect(typeof result.current.publishProfile).toBe("function");
  });
});
