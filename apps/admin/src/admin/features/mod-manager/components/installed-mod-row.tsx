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

export function InstalledModRow({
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
  exaroton: {
    connected: boolean;
  };
  modVersionOptions: Record<string, ModVersionsPayload["versions"]>;
  actions: {
    setModInstallTarget: (
      projectId: string,
      target: "client" | "server" | "both",
      sha256?: string,
    ) => void;
    loadModVersions: (projectId: string) => Promise<void>;
    applyModVersion: (projectId: string, versionId: string) => Promise<void>;
  };
}) {
  const projectId = mod.projectId ?? "";
  const modKey = projectId || mod.sha256;
  const isLocked = coreModPolicy.nonRemovableProjectIds.includes(projectId);
  const isFabric = projectId === coreModPolicy.fabricApiProjectId;
  const isFancy = projectId === coreModPolicy.fancyMenuProjectId;
  const versions = projectId ? (modVersionOptions[projectId] ?? []) : [];
  const selectedVersion = versions.some((v) => v.id === mod.versionId)
    ? mod.versionId
    : "";
  const compatibilityHint = installedHint(mod, exaroton.connected);

  return (
    <div
      className={`bg-black/10 border border-[var(--color-line)] rounded-[var(--radius-xl)] p-4 flex items-center gap-4 relative transition-all duration-200 ${isLocked ? "bg-white/5 border-[var(--color-brand-primary)]/20" : "hover:border-[var(--color-brand-primary)]/50"}`}
    >
      {!isLocked ? (
        <label className="absolute top-[18px] left-[14px] cursor-pointer z-10">
          <input
            type="checkbox"
            className="w-4 h-4 cursor-pointer accent-[var(--color-brand-primary)]"
            checked={selectedModKeys.has(modKey)}
            onChange={(event) => {
              const isChecked = event.currentTarget.checked;
              setSelectedModKeys((current) => {
                const next = new Set(current);
                if (isChecked) {
                  next.add(modKey);
                } else {
                  next.delete(modKey);
                }
                return next;
              });
            }}
          />
        </label>
      ) : null}

      <div
        className={`relative shrink-0 overflow-visible ${!isLocked && "ml-6"}`}
      >
        {isLocked ? (
          <span className="absolute -top-2 -right-2 z-20 rounded-full bg-[var(--color-brand-primary)] px-2 py-0.5 text-[11px] font-bold text-white shadow-lg hidden sm:block">
            CORE
          </span>
        ) : isDraft ? (
          <span className="absolute -top-2 -right-2 z-20 rounded-full bg-[var(--color-warning)] px-2 py-0.5 text-[11px] font-bold text-white shadow-lg hidden sm:block">
            DRAFT
          </span>
        ) : null}
        <div
          className={`w-12 h-12 rounded-lg flex items-center justify-center border overflow-hidden p-[2px] shadow-inner ${isLocked ? "bg-[var(--color-brand-primary)]/10 border-[var(--color-brand-primary)]/30 text-[var(--color-brand-primary)]" : "bg-black/20 border-[var(--color-line)]"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mod.iconUrl || MODRINTH_FALLBACK_ICON_URL}
            alt={mod.name}
            className="w-full h-full object-contain rounded-md"
            onError={handleInstalledIconError}
          />
          <UiIcon className="w-[28px] h-[28px] hidden" name="extension" />
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h4 className="font-bold text-[1rem] m-0 text-[var(--color-text-primary)] truncate">
            {mod.name}
          </h4>
          {mod.versionId ? (
            <span className="text-[11px] bg-black/30 border border-[var(--color-line)] px-1.5 py-0.5 rounded font-mono text-[var(--color-text-muted)] hidden sm:block tracking-tight">
              {mod.versionId}
            </span>
          ) : null}
          {mod.slug ? (
            <a
              href={`https://modrinth.com/mod/${mod.slug}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] shrink-0 flex items-center"
              title="View on Modrinth"
            >
              <UiIcon className="w-[16px] h-[16px]" name="open_in_new" />
            </a>
          ) : null}
        </div>
        <p className="text-[11px] text-[var(--color-text-muted)] truncate m-0 mt-0.5 max-w-lg font-mono tracking-tight opacity-70">
          {projectId || mod.sha256}
        </p>
        {compatibilityHint ? (
          <p className="text-[11px] font-semibold text-[var(--color-danger)] m-0 mt-1">
            {compatibilityHint}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-4 shrink-0 sm:pl-4 sm:border-l border-[var(--color-line)]">
        {exaroton.connected ? (
          <div className="flex flex-col items-end sm:mr-2">
            <span className="text-[11px] font-bold uppercase text-[var(--color-text-muted)] hidden sm:block">
              Target
            </span>
            <select
              value={mod.side || (isFabric ? "both" : "client")}
              className="bg-transparent border-none text-xs sm:text-sm p-0 m-0 text-right focus:ring-0 cursor-pointer text-[var(--color-brand-primary)] font-medium"
              disabled={(isLocked && !isFabric) || isFancy}
              onChange={(event) =>
                actions.setModInstallTarget(
                  projectId,
                  event.currentTarget.value as "client" | "server" | "both",
                  mod.sha256,
                )
              }
              title={isFancy ? "FancyMenu is User only" : "Install target"}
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

        <div className="flex items-center gap-2">
          {projectId ? (
            <>
              {versions.length > 0 ? (
                <select
                  value={selectedVersion}
                  className="bg-black/20 border border-[var(--color-line)] rounded-lg text-xs font-bold px-2 py-1 focus:border-[var(--color-brand-primary)]"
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
                  className="px-3 py-1.5 rounded-lg bg-black/20 border border-[var(--color-line)] text-xs font-bold hover:bg-black/40 hover:text-white transition-colors"
                  onClick={() => void actions.loadModVersions(projectId)}
                  disabled={isLocked}
                >
                  Find Updates
                </button>
              )}
            </>
          ) : null}

          <button
            className="px-3 py-1.5 rounded-lg bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-xs font-bold hover:bg-[var(--color-danger)]/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-transparent hover:border-[var(--color-danger)]/30"
            disabled={isLocked}
            onClick={() =>
              setRemoveTarget({ projectId, sha256: mod.sha256, name: mod.name })
            }
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
