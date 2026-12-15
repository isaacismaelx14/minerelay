import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppContextMenu, ConnectionBadge } from "./AppOverlays";

const noop = () => {};

describe("ConnectionBadge", () => {
  it("floats over the window and announces the retry countdown", () => {
    const html = renderToStaticMarkup(
      <ConnectionBadge
        status="retrying"
        retryCount={2}
        retryCountdownSec={5}
        onRetry={noop}
      />,
    );

    expect(html).toContain('role="status"');
    expect(html).toMatch(/class="[^"]*\bfixed\b/);
    expect(html).toContain("Lost connection · retrying in 5s (2/3)");
    expect(html).not.toContain("<button");
  });

  it("offers a manual retry once auto retry stops", () => {
    const html = renderToStaticMarkup(
      <ConnectionBadge
        status="disconnected"
        retryCount={3}
        retryCountdownSec={0}
        onRetry={noop}
      />,
    );

    expect(html).toContain("Lost connection · auto retry stopped");
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Retry<\/button>/);
  });
});

describe("AppContextMenu", () => {
  it("renders a fixed menu at the pointer position", () => {
    const html = renderToStaticMarkup(
      <AppContextMenu x={120} y={48} onRefresh={noop} />,
    );

    expect(html).toContain('role="menu"');
    expect(html).toContain("data-app-context-menu");
    expect(html).toMatch(/class="[^"]*\bfixed\b/);
    expect(html).toContain("left:120px");
    expect(html).toContain("top:48px");
    expect(html).toMatch(/role="menuitem"[^>]*>Refresh</);
  });
});
