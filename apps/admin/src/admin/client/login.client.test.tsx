"use client";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminLoginPage } from "./login.client";

const API_ORIGIN = "https://api.example.com";

vi.mock("./login-background", () => ({
  LoginBackground: () => null,
}));

vi.mock("./http", async () => {
  const actual = await vi.importActual<typeof import("./http")>("./http");
  return {
    ...actual,
    buildAdminApiUrl: vi.fn((path: string) => `${API_ORIGIN}${path}`),
  };
});

describe("AdminLoginPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState({}, "", "/login");
  });

  it("blocks empty submits without calling the API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    render(<AdminLoginPage />);

    fireEvent.submit(
      screen.getByRole("button", { name: "Sign In" }).closest("form")!,
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      await screen.findByText("Enter email and password."),
    ).toBeInTheDocument();
  });

  it("shows an error when login fails", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "Invalid password." }), {
        status: 401,
        headers: {
          "content-type": "application/json",
        },
      }),
    );

    render(<AdminLoginPage />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "player@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => {
      expect(screen.getByText("Invalid password.")).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_ORIGIN}/v1/auth/sign-in/email`,
    );
  });

  it("starts Discord OAuth with Better Auth social sign-in", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          url: "https://discord.com/api/oauth2/authorize?client_id=test",
          redirect: true,
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      ),
    );

    render(<AdminLoginPage />);

    fireEvent.click(
      screen.getByRole("button", { name: "Continue with Discord" }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_ORIGIN}/v1/auth/sign-in/social`,
    );
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(request?.method).toBe("POST");
    expect(request?.credentials).toBe("include");
    expect(request?.headers).toEqual({ "content-type": "application/json" });
    const parsed = JSON.parse(String(request?.body ?? "{}")) as {
      provider?: string;
      callbackURL?: string;
    };
    expect(parsed.provider).toBe("discord");
    expect(parsed.callbackURL?.startsWith("http://localhost")).toBe(true);
    expect(parsed.callbackURL?.endsWith("/")).toBe(true);
  });
});
