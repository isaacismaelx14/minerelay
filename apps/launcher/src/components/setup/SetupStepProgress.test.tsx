import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SetupStepProgress } from "./SetupStepProgress";
import { wizardSteps } from "./shared";

describe("SetupStepProgress", () => {
  const active = wizardSteps[1];
  const html = renderToStaticMarkup(<SetupStepProgress step={active} />);

  it("is an ordered list named for assistive tech", () => {
    expect(html).toMatch(/^<ol[^>]*aria-label="Onboarding steps"/);
    expect(html.match(/<li/g)).toHaveLength(wizardSteps.length);
  });

  it("marks only the active step as current", () => {
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toMatch(
      new RegExp(`<li[^>]*aria-current="step"[^>]*>.*?Step 2: ${active}`),
    );
  });
});
