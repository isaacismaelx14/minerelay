import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useInvitesPageModel } from "./use-invites-page-model";

const { requestJsonMock, usePathnameMock } = vi.hoisted(() => ({
  requestJsonMock: vi.fn(),
  usePathnameMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: usePathnameMock,
}));

vi.mock("@/admin/client/http", () => ({
  requestJson: requestJsonMock,
}));

describe("useInvitesPageModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePathnameMock.mockReturnValue("/s/alpha/invites");
    requestJsonMock.mockImplementation(async (url: string, method: string) => {
      if (url === "/v1/s/alpha/invites" && method === "GET") {
        return [];
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
  });

  it("loads pending invites for the scoped server", async () => {
    const { result } = renderHook(() => useInvitesPageModel());

    await waitFor(() => {
      expect(result.current.isBusy.loading).toBe(false);
    });

    expect(requestJsonMock).toHaveBeenCalledWith("/v1/s/alpha/invites", "GET");
    expect(result.current.invites).toEqual([]);
  });

  it("creates link invite and stores latest token", async () => {
    requestJsonMock.mockImplementation(
      async (url: string, method: string, body?: unknown) => {
        if (url === "/v1/s/alpha/invites" && method === "GET") {
          return [];
        }
        if (url === "/v1/s/alpha/invites" && method === "POST") {
          expect(body).toEqual({
            type: "link",
            role: "guest",
            playerOnly: false,
            addAsPlayer: false,
          });
          return {
            id: "invite-1",
            type: "link",
            role: "guest",
            playerOnly: false,
            addAsPlayer: false,
            expiresAt: new Date().toISOString(),
            inviteToken: "token-abc",
          };
        }
        throw new Error(`Unexpected request: ${method} ${url}`);
      },
    );

    const { result } = renderHook(() => useInvitesPageModel());

    await waitFor(() => {
      expect(result.current.isBusy.loading).toBe(false);
    });

    await act(async () => {
      result.current.setForm((current) => ({ ...current, type: "link" }));
    });

    await act(async () => {
      await result.current.createInvite();
    });

    expect(result.current.latestInviteLink).toBe(
      `${window.location.origin}/invite/token-abc`,
    );
    expect(result.current.status.tone).toBe("ok");

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    await act(async () => {
      await result.current.copyInviteLink();
    });

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/invite/token-abc`,
    );
    expect(result.current.status.text).toBe("Invite link copied.");
  });
});
