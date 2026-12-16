import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LauncherConnectPage } from "./launcher-connect-page";

const requestJsonMock = vi.fn();

vi.mock("@/admin/client/http", () => ({
  requestJson: (...args: unknown[]) => requestJsonMock(...args),
}));

describe("LauncherConnectPage", () => {
  beforeEach(() => {
    requestJsonMock.mockReset();
  });

  it("creates a pairing claim without server selection in web", async () => {
    requestJsonMock.mockResolvedValueOnce({
      claimId: "claim-1",
      pairingToken: "pairing-token",
      pairingCode: "ABCD1234",
      deepLink: "minerelay://pair?token=pairing-token",
      expiresAt: "2026-03-20T00:00:00.000Z",
    });

    render(<LauncherConnectPage />);

    await userEvent.click(
      screen.getByRole("button", { name: /Open Launcher/i }),
    );

    await waitFor(() => {
      expect(requestJsonMock).toHaveBeenNthCalledWith(
        1,
        "/v1/account/launcher/pairing/claims",
        "POST",
        {},
      );
    });

    expect(
      await screen.findByText(/Pairing link created/i),
    ).toBeInTheDocument();
  });

  it("renders updated guidance about launcher-side server selection", async () => {
    requestJsonMock.mockRejectedValueOnce(new Error("not called"));

    render(<LauncherConnectPage />);

    expect(
      screen.getByText(/Server selection happens inside launcher/i),
    ).toBeInTheDocument();
  });
});
