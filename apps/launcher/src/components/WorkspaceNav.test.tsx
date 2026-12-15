import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WorkspaceNav } from "./WorkspaceNav";

describe("WorkspaceNav", () => {
  const html = renderToStaticMarkup(
    <WorkspaceNav activeView="catalog" onSelect={() => {}} />,
  );

  it("keeps every section name available when labels collapse to icons", () => {
    for (const label of [
      "Overview",
      "Source &amp; Paths",
      "Catalog",
      "Activity",
    ]) {
      expect(html).toMatch(
        new RegExp(
          `<span class="[^"]*max-\\[1080px\\]:sr-only[^"]*">${label}</span>`,
        ),
      );
    }
    expect(html).not.toContain("max-[1080px]:hidden");
  });

  it("marks only the active section as the current page", () => {
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="page"[^>]*>(?:(?!<\/button>).)*Catalog</,
    );
  });

  it("hides decorative icons from assistive tech", () => {
    const svgs = html.match(/<svg[^>]*>/g) ?? [];
    expect(svgs).toHaveLength(4);
    for (const svg of svgs) expect(svg).toContain('aria-hidden="true"');
  });
});
