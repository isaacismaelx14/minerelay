"use client";

import { useMemo, useState } from "react";
import { Button, Modal } from "@minerelay/ui";
import { useModManagerPageModel } from "../hooks/use-mod-manager-page-model";
import { useTopBarModel } from "@/admin/features/shell/hooks/use-top-bar-model";
import { StatusMessage } from "@/admin/shared/ui/status-message";
import { MODRINTH_FALLBACK_ICON_URL, saveCartToStorage } from "./mod-domain";
import { UiIcon } from "./mod-icons";
import { AddModsModal } from "./add-mods-modal";
import { InstalledModRow } from "./installed-mod-row";
import { ModGridCardItem } from "./mod-grid-card";

export function ModManagerPage() {
  const { saveDraft } = useTopBarModel();
  const {
    exaroton,
    modVersionOptions,
    effectiveCorePolicy,
    selectedMods,
    baselineMods,
    statuses,
    requestAndConfirmInstall,
    removeMod,
    removeModsBulk,
    setModInstallTarget,
    setModsInstallTargetBulk,
    loadModVersions,
    applyModVersion,
    syncExarotonMods,
  } = useModManagerPageModel();

  const publishedModKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const mod of baselineMods) {
      keys.add(mod.projectId ?? mod.sha256);
    }
    return keys;
  }, [baselineMods]);

  const [showAddMods, setShowAddMods] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<"client" | "server" | "both">(
    "both",
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedModKeys, setSelectedModKeys] = useState<Set<string>>(
    new Set(),
  );
  const [removeTarget, setRemoveTarget] = useState<{
    projectId: string;
    sha256: string;
    name: string;
  } | null>(null);
  const [showBulkRemove, setShowBulkRemove] = useState(false);

  const coreMods = useMemo(
    () =>
      selectedMods.filter(
        (mod) =>
          mod.projectId &&
          effectiveCorePolicy.lockedProjectIds.includes(mod.projectId),
      ),
    [selectedMods, effectiveCorePolicy],
  );
  const userMods = useMemo(
    () =>
      selectedMods.filter(
        (mod) =>
          !(
            mod.projectId &&
            effectiveCorePolicy.lockedProjectIds.includes(mod.projectId)
          ),
      ),
    [selectedMods, effectiveCorePolicy],
  );
  const selectableMods = useMemo(
    () =>
      selectedMods.filter(
        (mod) =>
          !effectiveCorePolicy.nonRemovableProjectIds.includes(
            mod.projectId ?? "",
          ),
      ),
    [selectedMods, effectiveCorePolicy],
  );
  const allSelectableSelected =
    selectableMods.length > 0 &&
    selectableMods.every((mod) =>
      selectedModKeys.has(mod.projectId || mod.sha256),
    );
  const selectedBulkEntries = useMemo(
    () =>
      selectedMods
        .filter((mod) =>
          selectedModKeys.has((mod.projectId || mod.sha256) as string),
        )
        .map((mod) => ({
          projectId: mod.projectId,
          sha256: mod.sha256 as string,
        })),
    [selectedModKeys, selectedMods],
  );

  return (
    <div className="flex flex-col gap-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight m-0">
            Central Mods Manager
          </h1>
          <p className="text-[var(--color-text-muted)] mt-1 mb-0 text-sm">
            Manage, install, and update server-side and client-side
            modifications across the instance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="ml-auto flex items-center gap-2">
            {exaroton.connected ? (
              <Button
                variant="ghost"
                size="md"
                onClick={() => void syncExarotonMods()}
                icon={<UiIcon className="w-[18px] h-[18px]" name="sync" />}
              >
                Sync Server Mods
              </Button>
            ) : null}
            <Button
              variant="primary"
              size="md"
              onClick={() => setShowAddMods(true)}
              icon={<UiIcon className="w-[18px] h-[18px]" name="explore" />}
            >
              Find Mods
            </Button>
          </div>
        </div>
      </div>

      <StatusMessage status={statuses.mods} />

      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold flex items-center gap-2 whitespace-nowrap m-0 bg-transparent text-[var(--color-text-primary)]">
            <UiIcon
              className="w-[18px] h-[18px] text-[var(--color-success)]"
              name="check_circle"
            />
            Installed Mods
            <span className="bg-[var(--color-success)]/10 text-[var(--color-success)] px-2 py-0.5 rounded text-xs border border-[var(--color-success)]/20 ml-2">
              {selectedMods.length} Active
            </span>
          </h3>

          <div className="flex items-center gap-4">
            <div className="flex items-center bg-black/20 p-1 rounded-lg border border-[var(--color-line)]">
              <button
                type="button"
                className={`w-8 h-8 rounded shrink-0 flex items-center justify-center transition-colors cursor-pointer border-none ${viewMode === "grid" ? "bg-white/10 text-white shadow-sm" : "bg-transparent text-[var(--color-text-muted)] hover:text-white"}`}
                onClick={() => setViewMode("grid")}
                title="Grid View"
              >
                <UiIcon className="w-[18px] h-[18px]" name="grid_view" />
              </button>
              <button
                type="button"
                className={`w-8 h-8 rounded shrink-0 flex items-center justify-center transition-colors cursor-pointer border-none ${viewMode === "list" ? "bg-white/10 text-white shadow-sm" : "bg-transparent text-[var(--color-text-muted)] hover:text-white"}`}
                onClick={() => setViewMode("list")}
                title="List View"
              >
                <UiIcon className="w-[18px] h-[18px]" name="view_list" />
              </button>
            </div>

            <label className="flex items-center gap-2 whitespace-nowrap cursor-pointer text-[0.85rem] text-[var(--color-text-primary)] font-medium transition-colors hover:text-white border-l border-[var(--color-line)] pl-4">
              <input
                type="checkbox"
                className="w-4 h-4 cursor-pointer accent-[var(--color-brand-primary)]"
                checked={allSelectableSelected}
                onChange={(event) => {
                  if (!event.currentTarget.checked) {
                    setSelectedModKeys(new Set());
                    return;
                  }
                  setSelectedModKeys(
                    new Set(
                      selectableMods.map(
                        (mod) => (mod.projectId || mod.sha256) as string,
                      ),
                    ),
                  );
                }}
              />
              Select All
            </label>

            {selectedBulkEntries.length > 0 ? (
              <div className="flex items-center gap-2 pl-4 border-l border-[var(--color-line)]">
                {exaroton.connected ? (
                  <>
                    <select
                      value={bulkTarget}
                      onChange={(event) =>
                        setBulkTarget(
                          event.currentTarget.value as
                            | "client"
                            | "server"
                            | "both",
                        )
                      }
                      className="bg-black/20 border border-[var(--color-line)] rounded-lg text-xs font-bold px-2 py-1 text-[var(--color-text-primary)]"
                    >
                      <option
                        value="client"
                        className="bg-[var(--color-bg-base)]"
                      >
                        Bulk: User
                      </option>
                      <option
                        value="both"
                        className="bg-[var(--color-bg-base)]"
                      >
                        Bulk: User + Server
                      </option>
                      <option
                        value="server"
                        className="bg-[var(--color-bg-base)]"
                      >
                        Bulk: Server
                      </option>
                    </select>
                    <Button
                      variant="outline"
                      size="xs"
                      className="!text-[var(--color-brand-primary)] !bg-[var(--color-brand-primary)]/10 hover:not-disabled:!border-[var(--color-brand-primary)]/30 hover:not-disabled:!bg-[var(--color-brand-primary)]/20"
                      onClick={() =>
                        setModsInstallTargetBulk(
                          selectedBulkEntries,
                          bulkTarget,
                        )
                      }
                    >
                      Apply Target
                    </Button>
                  </>
                ) : null}
                <Button
                  variant="danger"
                  size="xs"
                  onClick={() => setShowBulkRemove(true)}
                >
                  Delete Selected
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {selectedMods.length === 0 ? (
          <div className="border border-[var(--color-line)] border-dashed bg-black/10 rounded-xl p-10 flex flex-col items-center justify-center gap-3 text-center transition-colors">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center border border-[var(--color-line)] mb-2 shadow-inner">
              <UiIcon
                className="w-[32px] h-[32px] text-[var(--color-text-muted)]"
                name="package_2"
              />
            </div>
            <div className="flex flex-col gap-1 items-center">
              <h4 className="m-0 text-base font-bold text-[var(--color-text-primary)]">
                No mods loader
              </h4>
              <p className="m-0 text-[13px] text-[var(--color-text-muted)] max-w-sm leading-relaxed">
                Your server is currently vanilla. Click &apos;Find Mods&apos; to
                enhance your gameplay experience.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {userMods.length > 0 ? (
              <>
                <div className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mt-2 mb-1 pl-1 border-b border-[var(--color-line)] pb-2 flex items-center justify-between">
                  <span>Community Mods</span>
                  <span className="bg-white/10 px-2 py-0.5 rounded-full">
                    {userMods.length}
                  </span>
                </div>
                <div
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                      : "flex flex-col gap-3"
                  }
                >
                  {userMods.map((mod) =>
                    viewMode === "grid" ? (
                      <ModGridCardItem
                        key={`user-grid-${mod.projectId ?? mod.name}-${mod.versionId ?? mod.sha256}`}
                        mod={mod}
                        isDraft={
                          !publishedModKeys.has(mod.projectId ?? mod.sha256)
                        }
                        selectedModKeys={selectedModKeys}
                        setSelectedModKeys={setSelectedModKeys}
                        setRemoveTarget={setRemoveTarget}
                        coreModPolicy={effectiveCorePolicy}
                        exaroton={exaroton}
                        modVersionOptions={modVersionOptions}
                        actions={{
                          setModInstallTarget,
                          loadModVersions,
                          applyModVersion,
                        }}
                      />
                    ) : (
                      <InstalledModRow
                        key={`user-row-${mod.projectId ?? mod.name}-${mod.versionId ?? mod.sha256}`}
                        mod={mod}
                        isDraft={
                          !publishedModKeys.has(mod.projectId ?? mod.sha256)
                        }
                        selectedModKeys={selectedModKeys}
                        setSelectedModKeys={setSelectedModKeys}
                        setRemoveTarget={setRemoveTarget}
                        coreModPolicy={effectiveCorePolicy}
                        exaroton={exaroton}
                        modVersionOptions={modVersionOptions}
                        actions={{
                          setModInstallTarget,
                          loadModVersions,
                          applyModVersion,
                        }}
                      />
                    ),
                  )}
                </div>
              </>
            ) : null}

            {coreMods.length > 0 ? (
              <>
                <div className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mt-4 mb-1 pl-1 border-b border-[var(--color-line)] pb-2 flex items-center justify-between">
                  <span>Core System Mods</span>
                  <span className="bg-white/10 px-2 py-0.5 rounded-full">
                    {coreMods.length}
                  </span>
                </div>
                <div
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                      : "flex flex-col gap-3"
                  }
                >
                  {coreMods.map((mod) =>
                    viewMode === "grid" ? (
                      <ModGridCardItem
                        key={`core-grid-${mod.projectId ?? mod.name}-${mod.versionId ?? mod.sha256}`}
                        mod={mod}
                        isDraft={
                          !publishedModKeys.has(mod.projectId ?? mod.sha256)
                        }
                        selectedModKeys={selectedModKeys}
                        setSelectedModKeys={setSelectedModKeys}
                        setRemoveTarget={setRemoveTarget}
                        coreModPolicy={effectiveCorePolicy}
                        exaroton={exaroton}
                        modVersionOptions={modVersionOptions}
                        actions={{
                          setModInstallTarget,
                          loadModVersions,
                          applyModVersion,
                        }}
                      />
                    ) : (
                      <InstalledModRow
                        key={`core-row-${mod.projectId ?? mod.name}-${mod.versionId ?? mod.sha256}`}
                        mod={mod}
                        isDraft={
                          !publishedModKeys.has(mod.projectId ?? mod.sha256)
                        }
                        selectedModKeys={selectedModKeys}
                        setSelectedModKeys={setSelectedModKeys}
                        setRemoveTarget={setRemoveTarget}
                        coreModPolicy={effectiveCorePolicy}
                        exaroton={exaroton}
                        modVersionOptions={modVersionOptions}
                        actions={{
                          setModInstallTarget,
                          loadModVersions,
                          applyModVersion,
                        }}
                      />
                    ),
                  )}
                </div>
              </>
            ) : null}
          </div>
        )}
      </section>

      {showAddMods ? (
        <AddModsModal
          onClose={() => setShowAddMods(false)}
          onInstall={(cart) => {
            void (async () => {
              for (const entry of cart) {
                await requestAndConfirmInstall(entry.projectId);
              }
              saveCartToStorage([]);
              setShowAddMods(false);
            })();
          }}
        />
      ) : null}

      {showBulkRemove && selectedBulkEntries.length > 0 ? (
        <Modal onClose={() => setShowBulkRemove(false)}>
          <div className="flex items-center justify-between border-b border-[var(--color-line)] p-[16px_20px] shrink-0">
            <h3 className="m-0 text-lg">
              Remove {selectedBulkEntries.length} mod
              {selectedBulkEntries.length !== 1 ? "s" : ""}?
            </h3>
            <button
              className="bg-transparent border-none text-[var(--color-text-muted)] cursor-pointer text-[1.2rem] flex items-center justify-center w-[32px] h-[32px] rounded-[var(--radius-sm)] transition-all duration-200 hover:bg-white/10 hover:text-white"
              type="button"
              aria-label="Close"
              onClick={() => setShowBulkRemove(false)}
            >
              ✕
            </button>
          </div>
          <div className="p-5 overflow-y-auto flex flex-col gap-4">
            <p className="border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)] p-4 rounded-xl text-sm leading-relaxed m-0">
              The following mods will be removed from the profile draft. This
              change requires a publish to apply to users.
            </p>
            <ul className="m-0 p-0 list-none flex flex-col gap-1.5 max-h-60 overflow-y-auto">
              {selectedMods
                .filter((mod) =>
                  selectedModKeys.has((mod.projectId || mod.sha256) as string),
                )
                .map((mod) => (
                  <li
                    key={mod.projectId || mod.sha256}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg bg-black/20 border border-[var(--color-line)]"
                  >
                    <img
                      src={mod.iconUrl || MODRINTH_FALLBACK_ICON_URL}
                      alt=""
                      className="w-7 h-7 rounded shrink-0 object-contain"
                      onError={(event) => {
                        const image = event.currentTarget;
                        if (image.dataset.fallbackApplied === "true") {
                          image.style.display = "none";
                          return;
                        }
                        image.dataset.fallbackApplied = "true";
                        image.src = MODRINTH_FALLBACK_ICON_URL;
                      }}
                    />
                    <span className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                      {mod.name}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
          <div className="p-4 border-t border-[var(--color-line)] flex items-center justify-end gap-3 bg-black/10 shrink-0">
            <Button
              variant="flat"
              size="md"
              onClick={() => setShowBulkRemove(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              className="!bg-[var(--color-danger)] !text-white hover:not-disabled:!bg-[var(--color-danger)]/90 shadow-lg shadow-[var(--color-danger)]/20"
              onClick={() => {
                removeModsBulk(selectedBulkEntries);
                setSelectedModKeys(new Set());
                setShowBulkRemove(false);
                void saveDraft();
              }}
            >
              Confirm Remove
            </Button>
          </div>
        </Modal>
      ) : null}

      {removeTarget ? (
        <Modal onClose={() => setRemoveTarget(null)}>
          <div className="flex items-center justify-between border-b border-[var(--color-line)] p-[16px_20px] shrink-0">
            <h3 className="m-0 text-lg">Remove {removeTarget.name}?</h3>
            <button
              className="bg-transparent border-none text-[var(--color-text-muted)] cursor-pointer text-[1.2rem] flex items-center justify-center w-[32px] h-[32px] rounded-[var(--radius-sm)] transition-all duration-200 hover:bg-white/10 hover:text-white"
              type="button"
              aria-label="Close"
              onClick={() => setRemoveTarget(null)}
            >
              ✕
            </button>
          </div>
          <div className="p-5 overflow-y-auto">
            <p className="border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)] p-4 rounded-xl text-sm leading-relaxed m-0">
              This mod will be removed from the profile draft. This change
              requires a publish to apply to users.
            </p>
          </div>
          <div className="p-4 border-t border-[var(--color-line)] flex items-center justify-end gap-3 bg-black/10 shrink-0">
            <Button
              variant="flat"
              size="md"
              onClick={() => setRemoveTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              className="!bg-[var(--color-danger)] !text-white hover:not-disabled:!bg-[var(--color-danger)]/90 shadow-lg shadow-[var(--color-danger)]/20"
              onClick={() => {
                removeMod(removeTarget.projectId, removeTarget.sha256);
                setRemoveTarget(null);
                void saveDraft();
              }}
            >
              Confirm Remove
            </Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
