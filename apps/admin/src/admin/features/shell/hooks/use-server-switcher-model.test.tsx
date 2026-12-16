import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useServerSwitcherModel } from "./use-server-switcher-model";

const { requestJsonMock, pushMock, usePathnameMock } = vi.hoisted(() => ({
  requestJsonMock: vi.fn(),
  pushMock: vi.fn(),
  usePathnameMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: usePathnameMock,
  useRouter: () => ({
    push: pushMock,
  }),
}));

vi.mock("@/admin/client/http", () => ({
  requestJson: requestJsonMock,
}));

describe("useServerSwitcherModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePathnameMock.mockReturnValue("/s/alpha");
    requestJsonMock.mockImplementation(
      async (url: string, method: string, body?: unknown) => {
        if (url === "/v1/servers" && method === "GET") {
          return [
            {
              id: "server-1",
              slug: "alpha",
              name: "Alpha",
              address: "alpha.example.com",
              isArchived: false,
              isPublic: false,
              role: "owner",
              isPlayer: true,
              playerOnly: false,
              systemReadOnly: false,
            },
            {
              id: "server-2",
              slug: "beta",
              name: "Beta",
              address: "beta.example.com",
              isArchived: false,
              isPublic: false,
              role: "admin",
              isPlayer: true,
              playerOnly: false,
              systemReadOnly: false,
            },
          ];
        }

        if (url === "/v1/servers/active" && method === "GET") {
          return {
            activeServer: { id: "server-1", slug: "alpha", name: "Alpha" },
          };
        }

        if (url === "/v1/servers/switch" && method === "POST") {
          const payload = body as { serverSlug: string };
          return {
            activeServer: {
              id: payload.serverSlug === "beta" ? "server-2" : "server-1",
              slug: payload.serverSlug,
              name: payload.serverSlug === "beta" ? "Beta" : "Alpha",
            },
          };
        }

        throw new Error(`Unexpected request: ${method} ${url}`);
      },
    );
  });

  it("loads available admin servers and active slug", async () => {
    const { result } = renderHook(() =>
      useServerSwitcherModel({ view: "overview" }),
    );

    await waitFor(() => {
      expect(result.current.servers).toHaveLength(2);
    });

    expect(result.current.activeServerSlug).toBe("alpha");
  });

  it("switches server and routes to the scoped admin view", async () => {
    const { result } = renderHook(() =>
      useServerSwitcherModel({ view: "overview" }),
    );

    await waitFor(() => {
      expect(result.current.servers).toHaveLength(2);
    });

    await act(async () => {
      await result.current.switchServer("beta");
    });

    expect(requestJsonMock).toHaveBeenCalledWith("/v1/servers/switch", "POST", {
      serverSlug: "beta",
    });
    expect(pushMock).toHaveBeenCalledWith("/s/beta");
  });
});
