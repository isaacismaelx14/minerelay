import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { AdminMod, CoreModPolicy } from "@/admin/client/types";

import { ModGridCardItem } from "./mod-grid-card";

const mod: AdminMod = {
  kind: "mod",
  name: "Sodium",
  provider: "modrinth",
  side: "client",
  projectId: "AANobbMI",
  url: "https://cdn.modrinth.com/sodium.jar",
  sha256: "abc",
};

const coreModPolicy: CoreModPolicy = {
  fabricApiProjectId: "P7dR8mSH",
  fancyMenuProjectId: "Wq5SjeWM",
  modMenuProjectId: "mOgUt4GM",
  fancyMenuDependencyProjectIds: [],
  modMenuDependencyProjectIds: [],
  lockedProjectIds: ["P7dR8mSH"],
  nonRemovableProjectIds: ["P7dR8mSH"],
  rules: {
    fabricApiRequired: true,
    fabricApiVersionEditable: true,
    fancyMenuRequiredWhenEnabled: true,
    modMenuRequired: true,
    fancyMenuEnabled: false,
  },
};

function Harness({ card }: { card: AdminMod }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  return (
    <ModGridCardItem
      mod={card}
      isDraft={false}
      selectedModKeys={selected}
      setSelectedModKeys={setSelected}
      setRemoveTarget={vi.fn()}
      coreModPolicy={coreModPolicy}
      exaroton={{ connected: false }}
      modVersionOptions={{}}
      actions={{
        setModInstallTarget: vi.fn(),
        loadModVersions: vi.fn().mockResolvedValue(undefined),
        applyModVersion: vi.fn().mockResolvedValue(undefined),
      }}
    />
  );
}

describe("ModGridCardItem selection", () => {
  it("selects the mod from its labelled checkbox exactly once per toggle", () => {
    render(<Harness card={mod} />);
    const checkbox = screen.getByRole("checkbox", { name: "Select Sodium" });

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  it("still toggles when the card itself is clicked", () => {
    render(<Harness card={mod} />);

    fireEvent.click(screen.getByRole("heading", { name: "Sodium" }));

    expect(
      screen.getByRole("checkbox", { name: "Select Sodium" }),
    ).toBeChecked();
  });

  it("offers no selection for locked core mods", () => {
    render(
      <Harness card={{ ...mod, name: "Fabric API", projectId: "P7dR8mSH" }} />,
    );

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
