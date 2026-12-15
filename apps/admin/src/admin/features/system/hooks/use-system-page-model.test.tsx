import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSystemPageModel } from "./use-system-page-model";

const { requestJsonMock } = vi.hoisted(() => ({
  requestJsonMock: vi.fn(),
}));

vi.mock("@/admin/client/http", () => ({
  requestJson: requestJsonMock,
}));

describe("useSystemPageModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requestJsonMock.mockImplementation(async (url: string, method: string) => {
      if (url === "/v1/system/settings" && method === "GET") {
        return {
          id: "global",
          defaultServerLimit: 5,
          featureDiscordAutoInviteEnabled: true,
          featurePublicServerJoinEnabled: false,
          inviteLinkTtlHours: 168,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
      if (url === "/v1/system/allowlist" && method === "GET") {
        return [];
      }
      if (url === "/v1/system/roles" && method === "GET") {
        return [];
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
  });

  it("loads system settings and allowlist", async () => {
    const { result } = renderHook(() => useSystemPageModel());

    await waitFor(() => {
      expect(result.current.isBusy.loading).toBe(false);
    });

    expect(result.current.canRead).toBe(true);
    expect(result.current.settings.defaultServerLimit).toBe("5");
    expect(result.current.allowlist).toEqual([]);
    expect(result.current.roleAssignments).toEqual([]);
  });

  it("saves settings with parsed numeric fields", async () => {
    requestJsonMock.mockImplementation(
      async (url: string, method: string, body?: unknown) => {
        if (url === "/v1/system/settings" && method === "GET") {
          return {
            id: "global",
            defaultServerLimit: 5,
            featureDiscordAutoInviteEnabled: true,
            featurePublicServerJoinEnabled: false,
            inviteLinkTtlHours: 168,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        }
        if (url === "/v1/system/allowlist" && method === "GET") {
          return [];
        }
        if (url === "/v1/system/roles" && method === "GET") {
          return [];
        }
        if (url === "/v1/system/settings" && method === "PATCH") {
          expect(body).toEqual({
            defaultServerLimit: 8,
            inviteLinkTtlHours: 72,
            featureDiscordAutoInviteEnabled: false,
            featurePublicServerJoinEnabled: true,
          });
          return {
            id: "global",
            defaultServerLimit: 8,
            featureDiscordAutoInviteEnabled: false,
            featurePublicServerJoinEnabled: true,
            inviteLinkTtlHours: 72,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        }
        throw new Error(`Unexpected request: ${method} ${url}`);
      },
    );

    const { result } = renderHook(() => useSystemPageModel());

    await waitFor(() => {
      expect(result.current.isBusy.loading).toBe(false);
    });

    await act(async () => {
      result.current.setSettings((current) => ({
        ...current,
        defaultServerLimit: "8",
        inviteLinkTtlHours: "72",
        featureDiscordAutoInviteEnabled: false,
        featurePublicServerJoinEnabled: true,
      }));
    });

    await act(async () => {
      await result.current.saveSettings();
    });

    expect(result.current.status.tone).toBe("ok");
    expect(result.current.settings.defaultServerLimit).toBe("8");
  });

  it("assigns and revokes system roles", async () => {
    requestJsonMock.mockImplementation(
      async (url: string, method: string, body?: unknown) => {
        if (url === "/v1/system/settings" && method === "GET") {
          return {
            id: "global",
            defaultServerLimit: 5,
            featureDiscordAutoInviteEnabled: true,
            featurePublicServerJoinEnabled: false,
            inviteLinkTtlHours: 168,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        }
        if (url === "/v1/system/allowlist" && method === "GET") {
          return [];
        }
        if (url === "/v1/system/roles" && method === "GET") {
          return [
            {
              id: "r1",
              userId: "u1",
              role: "support_readonly",
              createdByUserId: "owner-1",
              createdAt: new Date().toISOString(),
              user: {
                id: "u1",
                email: "u1@example.com",
                name: "User One",
                username: "userone",
                displayUsername: "User One",
              },
            },
          ];
        }
        if (url === "/v1/system/users?query=user" && method === "GET") {
          return [
            {
              id: "u2",
              email: "u2@example.com",
              name: "User Two",
              username: "usertwo",
              displayUsername: "User Two",
            },
          ];
        }
        if (url === "/v1/system/roles" && method === "POST") {
          expect(body).toEqual({
            userId: "u2",
            role: "system_owner",
          });
          return {
            id: "r2",
            userId: "u2",
            role: "system_owner",
            createdByUserId: "owner-1",
            createdAt: new Date().toISOString(),
            user: {
              id: "u2",
              email: "u2@example.com",
              name: "User Two",
              username: "usertwo",
              displayUsername: "User Two",
            },
          };
        }
        if (
          url === "/v1/system/roles/u1/support_readonly" &&
          method === "DELETE"
        ) {
          return { revoked: true };
        }
        throw new Error(`Unexpected request: ${method} ${url}`);
      },
    );

    const { result } = renderHook(() => useSystemPageModel());

    await waitFor(() => {
      expect(result.current.isBusy.loading).toBe(false);
    });

    await act(async () => {
      result.current.setUserSearchQuery("user");
      await result.current.searchUsers();
    });

    await act(async () => {
      result.current.setSelectedUserId("u2");
      await result.current.assignSystemRole("system_owner");
    });

    await act(async () => {
      await result.current.revokeSystemRole("u1", "support_readonly");
    });

    expect(result.current.status.tone).toBe("ok");
  });
});
