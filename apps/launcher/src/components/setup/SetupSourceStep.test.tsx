import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SetupStepProps } from "./shared";
import { SetupSourceStep } from "./SetupSourceStep";

function createCore(
  overrides: Partial<SetupStepProps["core"]> = {},
): SetupStepProps["core"] {
  return {
    launcherAccountSession: null,
    launcherAccountServers: [],
    waitingForLauncherPairLink: false,
    openLauncherBrowserLogin: vi.fn(async () => undefined),
    selectLauncherServer: vi.fn(async () => undefined),
    beginWizardPathsStep: vi.fn(async () => undefined),
    isActionBusy: () => false,
    ...overrides,
  } as unknown as SetupStepProps["core"];
}

describe("SetupSourceStep", () => {
  it("renders browser-first login messaging when unauthenticated", () => {
    const html = renderToStaticMarkup(
      <SetupSourceStep core={createCore()} />,
    ).toLowerCase();

    expect(html).toContain("sign in in browser");
    expect(html).toContain("/launcher/connect");
    expect(html).not.toContain("api-base-url");
    expect(html).not.toContain("pairing-code");
  });

  it("renders playable server selector for authenticated users", () => {
    const html = renderToStaticMarkup(
      <SetupSourceStep
        core={createCore({
          launcherAccountSession: {
            authenticated: true,
            installationId: "installation-1",
            tokenId: "token-1",
            user: {
              id: "user-1",
              email: "user@example.com",
              name: "User",
              username: "user_one",
              displayUsername: "user_one",
              image: null,
            },
            selectedServer: {
              id: "server-1",
              slug: "alpha",
              name: "Alpha",
              address: "alpha.example.com",
              selected: true,
            },
          },
          launcherAccountServers: [
            {
              id: "server-1",
              slug: "alpha",
              name: "Alpha",
              address: "alpha.example.com",
              selected: true,
            },
          ],
        })}
      />,
    );

    expect(html).toContain("Authenticated");
    expect(html).toContain("Alpha (alpha.example.com)");
    expect(html).toContain("Open Browser Connect Again");
    expect(html).toMatch(
      /role="combobox"[^>]*aria-label="Playable server"|aria-label="Playable server"[^>]*role="combobox"/,
    );
  });

  it("labels the manual pair link field and keeps its focus ring", () => {
    const html = renderToStaticMarkup(
      <SetupSourceStep
        core={createCore({ waitingForLauncherPairLink: true })}
      />,
    );

    const input = html.match(/<input[^>]*>/)?.[0] ?? "";
    expect(input).toContain('aria-label="Pair link"');
    expect(input).not.toContain("outline-none");
  });
});
