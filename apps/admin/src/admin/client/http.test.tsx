import { beforeEach, describe, expect, it, vi } from "vitest";

import { authFetch, buildEventSourceUrl, readError } from "./http";

const API_ORIGIN = "https://api.example.com";

describe("readError", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.pushState({}, "", "/");
    process.env.NEXT_PUBLIC_ADMIN_API_ORIGIN = API_ORIGIN;
  });

  it("extracts the first API validation message", async () => {
    const response = new Response(
      JSON.stringify({ message: ["Missing password", "ignored"] }),
      {
        status: 400,
        headers: {
          "content-type": "application/json",
        },
      },
    );

    await expect(readError(response, "fallback")).resolves.toBe(
      "Missing password",
    );
  });
});

describe("authFetch", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.pushState({}, "", "/");
    process.env.NEXT_PUBLIC_ADMIN_API_ORIGIN = API_ORIGIN;
  });

  it("sends authenticated cookie request to the configured API origin", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true })));

    const response = await authFetch("/v1/admin/bootstrap");

    expect(response.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_ORIGIN}/v1/admin/bootstrap`,
    );
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("include");
  });

  it("returns 401 responses without refresh retries", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("expired", { status: 401 }));

    const response = await authFetch("/v1/admin/bootstrap");

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("scopes admin requests to the current server route", async () => {
    window.history.pushState({}, "", "/s/alpha/identity");
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true })));

    await authFetch("/v1/admin/bootstrap");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_ORIGIN}/v1/s/alpha/admin/bootstrap`,
    );
  });
});

describe("buildEventSourceUrl", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.pushState({}, "", "/");
    process.env.NEXT_PUBLIC_ADMIN_API_ORIGIN = API_ORIGIN;
  });

  it("builds an absolute stream URL without token query params", () => {
    expect(
      buildEventSourceUrl("/v1/admin/profile/publish/stream", {
        jobId: "job-123",
      }),
    ).toBe(`${API_ORIGIN}/v1/admin/profile/publish/stream?jobId=job-123`);
  });

  it("builds a server-scoped stream URL when a server route is active", () => {
    window.history.pushState({}, "", "/s/bravo/launcher");
    expect(
      buildEventSourceUrl("/v1/admin/profile/publish/stream", {
        jobId: "job-123",
      }),
    ).toBe(
      `${API_ORIGIN}/v1/s/bravo/admin/profile/publish/stream?jobId=job-123`,
    );
  });
});
