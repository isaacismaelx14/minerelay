import { describe, expect, it } from "vitest";

import * as styles from "./styles";

const entries = Object.entries(styles);

describe("desktop workspace styles", () => {
  it("exports class strings", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const [, value] of entries) expect(typeof value).toBe("string");
  });

  it.each(entries)("%s uses theme tokens, not raw colors", (_name, value) => {
    expect(value).not.toMatch(/rgba?\(|#[0-9a-f]{3,8}\b/i);
    expect(value).not.toContain("indigo");
  });

  it.each(entries)(
    "%s has no breakpoint below the 920px minimum window width",
    (_name, value) => {
      expect(value).not.toContain("max-[920px]");
    },
  );

  it.each(entries)(
    "%s does not move static surfaces on hover",
    (_name, value) => {
      expect(value).not.toMatch(/hover:-?(translate|scale)/);
    },
  );
});
