"use client";

import type {
  AdminMod,
  CoreModPolicy,
  ModVersionsPayload,
} from "@/admin/client/types";
import {
  MODRINTH_FALLBACK_ICON_URL,
  installedHint,
  handleInstalledIconError,
} from "./mod-domain";
import { UiIcon } from "./mod-icons";

export function ModGridCardItem({
  mod,
  isDraft,
  selectedModKeys,
  setSelectedModKeys,
  setRemoveTarget,
  coreModPolicy,
  exaroton,
  modVersionOptions,
  actions,
}: {
  mod: AdminMod;
  isDraft: boolean;
  selectedModKeys: Set<string>;
  setSelectedModKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  setRemoveTarget: React.Dispatch<
    React.SetStateAction<{
      projectId: string;
      sha256: string;
      name: string;
    } | null>
  >;
  coreModPolicy: CoreModPolicy;
  exaroton: { connected: boolean };
  modVersionOptions: Record<string, ModVersionsPayload["versions"]>;
  actions: {
    setModInstallTarget: (
      projectId: string,
      target: "client" | "server" | "both",
      sha256?: string,
    ) => void | Promise<void>;
    loadModVersions: (projectId: string) => Promise<void>;
    applyModVersion: (projectId: string, versionId: string) => Promise<void>;
  };
}) {
  const isLocked = Boolean(
    mod.projectId && coreModPolicy.lockedProjectIds.includes(mod.projectId),
  );
  const isFabric = mod.projectId === coreModPolicy.fabricApiProjectId;
  const isFancy = mod.projectId === coreModPolicy.fancyMenuProjectId;
  const modKey = mod.projectId || mod.sha256 || "";
  const isSelected = selectedModKeys.has(modKey);
  const projectId = mod.projectId ?? "";

  const versions = projectId ? (modVersionOptions[projectId] ?? []) : [];
  const selectedVersion = versions.some((v) => v.id === mod.versionId)
    ? (mod.versionId ?? "")
    : "";
  const compatibilityHint = installedHint(mod, exaroton.connected);

  const toggleSelected = () => {
    if (isLocked) return;
    setSelectedModKeys((prev) => {
      const next = new Set(prev);
      if (next.has(modKey)) next.delete(modKey);
      else next.add(modKey);
      return next;
    });
  };

  return (
    // Clicking the card is a mouse shortcut; the checkbox is the accessible control.
    <div
      className={`bg-[var(--color-bg-card)] border ${isSelected ? "border-[var(--color-brand-primary)]" : "border-[var(--color-line)]"} rounded-xl p-5 flex flex-col gap-4 relative transition-colors ${!isLocked ? "cursor-pointer hover:border-[var(--color-brand-primary)]/50" : ""}`}
      onClick={toggleSelected}
    >
      <div className="flex justify-between items-start">
        <div className="relative shrink-0 overflow-visible">
          {isLocked ? (
            <div className="absolute -top-2 -right-2 bg-[var(--color-brand-primary)] px-1.5 py-0.5 text-[11px] font-bold text-white rounded-full opacity-90 z-20 hidden sm:block shadow-lg">
              CORE
            </div>
          ) : isDraft ? (
            <div className="absolute -top-2 -right-2 bg-[var(--color-warning)] px-1.5 py-0.5 text-[11px] font-bold text-white rounded-full opacity-90 z-20 hidden sm:block shadow-lg">
              DRAFT
            </div>
          ) : null}
          <div
            className={`w-14 h-14 rounded-lg flex items-center justify-center border overflow-hidden p-[2px] shadow-inner ${isLocked ? "bg-[var(--color-brand-primary)]/10 border-[var(--color-brand-primary)]/30 text-[var(--color-brand-primary)]" : "bg-black/20 border-[var(--color-line)]"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mod.iconUrl || MODRINTH_FALLBACK_ICON_URL}
              alt={mod.name}
              className="w-full h-full object-contain rounded-[4px]"
              onError={handleInstalledIconError}
            />
            <UiIcon className="w-[28px] h-[28px] hidden" name="extension" />
          </div>
        </div>
        {!isLocked && (
          <input
            type="checkbox"
            className="w-4 h-4 cursor-pointer accent-[var(--color-brand-primary)] shrink-0 mt-1"
            checked={isSelected}
            aria-label={`Select ${mod.name}`}
            onClick={(event) => event.stopPropagation()}
            onChange={toggleSelected}
          />
        )}
      </div>

      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <div className="flex items-center gap-2 justify-between">
          <h4 className="font-bold text-[0.95rem] m-0 text-[var(--color-text-primary)] truncate flex-1">
            {mod.name}
          </h4>
          {mod.slug ? (
            <a
              href={`https://modrinth.com/mod/${mod.slug}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] shrink-0 flex items-center transition-colors"
              title="View on Modrinth"
              onClick={(e) => e.stopPropagation()}
            >
              <UiIcon className="w-[18px] h-[18px]" name="open_in_new" />
            </a>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-0.5">
          {mod.versionId ? (
            <span className="text-[11px] bg-black/30 border border-[var(--color-line)] px-1.5 py-0.5 rounded font-mono text-[var(--color-text-muted)] max-w-[120px] truncate">
              {mod.versionId}
            </span>
          ) : null}
          <span className="text-[11px] text-[var(--color-text-muted)] truncate font-mono tracking-tight opacity-70">
            {projectId ||
              (mod.sha256 ? mod.sha256.substring(0, 12) + "..." : "Unknown ID")}
          </span>
          {compatibilityHint ? (
            <span className="px-1.5 py-0.5 rounded-md bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-[11px] font-bold border border-[var(--color-danger)]/20">
              {compatibilityHint}
            </span>
          ) : null}
        </div>
      </div>

      <div
        className="flex flex-col gap-3 pt-4 border-t border-[var(--color-line)]"
        onClick={(e) => e.stopPropagation()}
      >
        {exaroton.connected ? (
          <div className="flex flex-col items-start gap-1">
            <span className="text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
              Environment
            </span>
            <select
              value={mod.side || (isFabric ? "both" : "client")}
              disabled={isLocked && !isFabric}
              title={isFancy ? "FancyMenu is User only" : "Install target"}
              className="bg-black/20 border border-[var(--color-line)] rounded-lg text-xs font-bold px-2 py-1.5 w-full focus:border-[var(--color-brand-primary)]"
              onChange={(event) =>
                void actions.setModInstallTarget(
                  projectId,
                  event.currentTarget.value as "client" | "server" | "both",
                  mod.sha256,
                )
              }
            >
              {isFancy ? (
                <option value="client" className="bg-[var(--color-bg-base)]">
                  User
                </option>
              ) : (
                <>
                  <option value="client" className="bg-[var(--color-bg-base)]">
                    User
                  </option>
                  <option value="both" className="bg-[var(--color-bg-base)]">
                    User + Server
                  </option>
                  <option value="server" className="bg-[var(--color-bg-base)]">
                    Server
                  </option>
                </>
              )}
            </select>
          </div>
        ) : null}

        <div className="flex items-center gap-2 mt-auto">
          {projectId ? (
            <div className="flex-1 min-w-0">
              {versions.length > 0 ? (
                <select
                  value={selectedVersion}
                  className="bg-black/20 border border-[var(--color-line)] rounded-lg text-[11px] font-bold px-2 py-1.5 focus:border-[var(--color-brand-primary)] w-full cursor-pointer hover:bg-black/30 transition-colors"
                  onChange={(event) =>
                    void actions.applyModVersion(
                      projectId,
                      event.currentTarget.value,
                    )
                  }
                  disabled={isLocked}
                >
                  <option value="">Update...</option>
                  {versions.map((version) => (
                    <option
                      key={version.id}
                      value={version.id}
                      className="bg-[var(--color-bg-base)]"
                    >
                      {version.versionType === "release" ? "🚀" : "🧪"}{" "}
                      {version.name}
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  className="w-full px-2 py-1.5 rounded-lg bg-black/20 border border-[var(--color-line)] text-[11px] font-bold hover:bg-black/40 hover:text-white transition-colors text-center cursor-pointer"
                  onClick={() => void actions.loadModVersions(projectId)}
                  disabled={isLocked}
                >
                  Updates
                </button>
              )}
            </div>
          ) : null}

          <button
            className="px-3 py-1.5 rounded-lg bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-[11px] font-bold hover:bg-[var(--color-danger)]/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-transparent hover:border-[var(--color-danger)]/30 shrink-0 cursor-pointer"
            disabled={isLocked}
            onClick={() =>
              setRemoveTarget({
                projectId,
                sha256: mod.sha256,
                name: mod.name,
              })
            }
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
