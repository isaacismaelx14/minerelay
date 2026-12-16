import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useInviteAcceptModel } from "./use-invite-accept-model";

const { requestJsonMock } = vi.hoisted(() => ({
  requestJsonMock: vi.fn(),
}));

vi.mock("@/admin/client/http", () => ({
  requestJson: requestJsonMock,
}));

describe("useInviteAcceptModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not accept the invite until the user confirms", () => {
    const { result } = renderHook(() => useInviteAcceptModel("tok-1"));

    expect(result.current.state.phase).toBe("idle");
    expect(requestJsonMock).not.toHaveBeenCalled();
  });

  it("accepts the invite with the link token", async () => {
    requestJsonMock.mockResolvedValue({
      accepted: true,
      serverId: "server-1",
      serverSlug: "alpha",
      role: "admin",
      playerOnly: false,
    });
    const { result } = renderHook(() => useInviteAcceptModel("tok-1"));

    await act(async () => {
      await result.current.accept();
    });

    expect(requestJsonMock).toHaveBeenCalledWith("/v1/invites/accept", "POST", {
      token: "tok-1",
    });
    expect(result.current.state).toEqual({
      phase: "accepted",
      serverSlug: "alpha",
      canManageServer: true,
    });
  });

  it("does not offer server management to guests or player-only invites", async () => {
    requestJsonMock.mockResolvedValue({
      accepted: true,
      serverId: "server-1",
      serverSlug: "alpha",
      role: "guest",
      playerOnly: true,
    });
    const { result } = renderHook(() => useInviteAcceptModel("tok-1"));

    await act(async () => {
      await result.current.accept();
    });

    expect(result.current.state).toMatchObject({
      phase: "accepted",
      canManageServer: false,
    });
  });

  it("surfaces API errors and allows retrying", async () => {
    requestJsonMock.mockRejectedValueOnce(new Error("Invitation has expired."));
    const { result } = renderHook(() => useInviteAcceptModel("tok-1"));

    await act(async () => {
      await result.current.accept();
    });

    expect(result.current.state).toEqual({
      phase: "error",
      message: "Invitation has expired.",
    });
  });
});
