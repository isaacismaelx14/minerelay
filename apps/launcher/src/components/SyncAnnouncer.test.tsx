import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SyncAnnouncer, syncAnnouncement } from "./SyncAnnouncer";

describe("syncAnnouncement", () => {
  const base = { isSyncing: true, phase: "downloading", unknownTotal: false };

  it("says nothing while idle", () => {
    expect(syncAnnouncement({ ...base, isSyncing: false, percent: 40 })).toBe(
      "",
    );
  });

  it("only changes in 25% steps so screen readers are not flooded", () => {
    expect(syncAnnouncement({ ...base, percent: 3 })).toBe(
      "Downloading mods, 0%",
    );
    expect(syncAnnouncement({ ...base, percent: 24 })).toBe(
      "Downloading mods, 0%",
    );
    expect(syncAnnouncement({ ...base, percent: 26 })).toBe(
      "Downloading mods, 25%",
    );
    expect(syncAnnouncement({ ...base, percent: 99 })).toBe(
      "Downloading mods, 75%",
    );
  });

  it("drops the percentage when the total size is unknown", () => {
    expect(syncAnnouncement({ ...base, unknownTotal: true, percent: 50 })).toBe(
      "Downloading mods",
    );
  });

  it("announces the commit phase", () => {
    expect(
      syncAnnouncement({ ...base, phase: "committing", percent: 100 }),
    ).toBe("Applying changes");
  });
});

describe("SyncAnnouncer", () => {
  it("renders a visually hidden polite live region", () => {
    const html = renderToStaticMarkup(
      <SyncAnnouncer
        isSyncing
        phase="downloading"
        percent={50}
        unknownTotal={false}
      />,
    );
    expect(html).toBe(
      '<p class="sr-only" role="status" aria-live="polite">Downloading mods, 50%</p>',
    );
  });
});
