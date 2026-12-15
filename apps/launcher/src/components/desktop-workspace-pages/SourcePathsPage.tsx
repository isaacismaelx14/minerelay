import { Alert, Button, Card, Details } from "@minerelay/ui";
import { useState } from "react";
import type { DesktopWorkspaceCore, DesktopWorkspacePageStyles } from "./types";

export function SourcePathsPage({
  core,
  styles,
}: {
  core: DesktopWorkspaceCore;
  styles: DesktopWorkspacePageStyles;
}) {
  const {
    blockClass,
    paneHeadClass,
    subtitleClass,
    paneGridClass,
    panelCardClass,
    h3Class,
    dataListClass,
    dataItemClass,
    dataLabelClass,
    dataValueClass,
    actionsRowClass,
    primaryButtonClass,
    ghostButtonClass,
    inputBaseClass,
    selectClass,
    detailsClass,
  } = styles;

  const {
    launcherAccountSession,
    launcherAccountServers,
    waitingForLauncherPairLink,
    openLauncherBrowserLogin,
    applyLauncherPairLink,
    selectLauncherServer,
    logoutLauncherAccount,
    isActionBusy,
    isApiSourceMode,
    launcherServerControls,
    settings,
    updateLauncherSelection,
    launchers,
    updateCustomPath,
    pickManualLauncherFromSettings,
    instance,
    versionReadiness,
    saveSettings,
    pickMinecraftRootFromSettings,
    refreshVersionReadiness,
  } = core;
  const [pairLinkInput, setPairLinkInput] = useState("");

  const serverControlReady = Boolean(
    launcherServerControls?.enabled &&
    !launcherServerControls.reason &&
    launcherServerControls.permissions.canViewStatus,
  );

  const authDisplayName =
    launcherAccountSession?.user.displayUsername ??
    launcherAccountSession?.user.username ??
    launcherAccountSession?.user.email ??
    "--";
  const selectedServerSlug = launcherAccountSession?.selectedServer.slug ?? "";
  const hasPlayableServers = launcherAccountServers.length > 0;

  return (
    <div className={blockClass}>
      <div className={paneHeadClass}>
        <h2 className="text-[1.4rem] font-semibold tracking-[0.01em] text-white">
          Account & Paths
        </h2>
        <p className={subtitleClass}>
          Browser-authenticated launcher session, selected playable server,
          launcher executable, and live Minecraft root.
        </p>
      </div>

      <div className={paneGridClass}>
        <Card className={panelCardClass}>
          <h3 className={h3Class}>Account Session</h3>
          <div className={dataListClass}>
            {isApiSourceMode ? (
              <Alert tone="hint" className="text-[0.82rem]">
                <strong>Authenticated.</strong> Signed in as {authDisplayName}.
              </Alert>
            ) : (
              <Alert tone="error" className="text-[0.82rem]">
                <strong>Login required.</strong> Use browser login to continue.
              </Alert>
            )}

            {waitingForLauncherPairLink ? (
              <div style={{ display: "grid", gap: "8px" }}>
                <Alert tone="info" className="text-[0.82rem]">
                  Waiting for <code>minerelay://pair</code> deep-link handoff.
                </Alert>
                <p
                  className={subtitleClass}
                  style={{ margin: 0, fontSize: "0.8rem" }}
                >
                  If protocol handoff is blocked, paste the full{" "}
                  <code>minerelay://pair</code> link below.
                </p>
                <input
                  aria-label="Pair link"
                  className={inputBaseClass}
                  type="text"
                  value={pairLinkInput}
                  placeholder="minerelay://pair?token=..."
                  onChange={(event) => setPairLinkInput(event.target.value)}
                />
                <Button
                  className={ghostButtonClass}
                  onClick={() => void applyLauncherPairLink(pairLinkInput)}
                  disabled={isActionBusy("launcher:applyPairLink")}
                >
                  {isActionBusy("launcher:applyPairLink")
                    ? "Applying..."
                    : "Apply Pair Link Manually"}
                </Button>
              </div>
            ) : null}

            <div className={dataItemClass}>
              <span className={dataLabelClass}>Selected Server</span>
              <div className={dataValueClass}>
                {launcherAccountSession
                  ? `${launcherAccountSession.selectedServer.name} (${launcherAccountSession.selectedServer.address})`
                  : "--"}
              </div>
            </div>

            {isApiSourceMode && hasPlayableServers ? (
              <div className={dataItemClass}>
                <span className={dataLabelClass}>Switch Server</span>
                <select
                  aria-label="Switch server"
                  className={selectClass}
                  value={selectedServerSlug}
                  style={{
                    backgroundImage:
                      'url("data:image/svg+xml;utf8,<svg fill=\\"none\\" stroke=\\"%239ca3af\\" viewBox=\\"0 0 24 24\\" xmlns=\\"http://www.w3.org/2000/svg\\"><path stroke-linecap=\\"round\\" stroke-linejoin=\\"round\\" stroke-width=\\"2\\" d=\\"M19 9l-7 7-7-7\\"></path></svg>")',
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 14px center",
                    backgroundSize: "16px",
                  }}
                  onChange={(event) =>
                    void selectLauncherServer(event.target.value)
                  }
                  disabled={isActionBusy("launcher:selectServer")}
                >
                  {launcherAccountServers.map((server) => (
                    <option key={server.id} value={server.slug}>
                      {server.name} ({server.address})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {isApiSourceMode && !hasPlayableServers ? (
              <Alert tone="error" className="text-[0.82rem]">
                No playable servers available for this account yet.
              </Alert>
            ) : null}

            <div className={actionsRowClass}>
              <Button
                className={primaryButtonClass}
                onClick={() => void openLauncherBrowserLogin()}
                disabled={isActionBusy("launcher:browserLogin")}
              >
                {isActionBusy("launcher:browserLogin")
                  ? "Opening..."
                  : isApiSourceMode
                    ? "Open Browser Connect Again"
                    : "Sign In in Browser"}
              </Button>
              {isApiSourceMode ? (
                <Button
                  className={ghostButtonClass}
                  onClick={() => void logoutLauncherAccount()}
                  disabled={isActionBusy("launcher:logout")}
                >
                  {isActionBusy("launcher:logout")
                    ? "Logging out..."
                    : "Logout"}
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        {isApiSourceMode ? (
          <Card className={panelCardClass}>
            <h3 className={h3Class}>Server Control Access</h3>
            {serverControlReady ? (
              <Alert tone="hint" className="text-[0.82rem]">
                Real-time server controls are enabled for this server.
              </Alert>
            ) : (
              <Alert tone="info" className="text-[0.82rem]">
                Server controls are unavailable for this server/role.
              </Alert>
            )}
            <div className={dataListClass}>
              <div className={dataItemClass}>
                <span className={dataLabelClass}>Current Status</span>
                <div className={dataValueClass}>
                  {serverControlReady
                    ? "Ready"
                    : (launcherServerControls?.reason ??
                      "No status control permission")}
                </div>
              </div>
            </div>
          </Card>
        ) : null}

        <Card className={panelCardClass}>
          <h3 className={h3Class}>Launcher</h3>
          <div className={dataListClass}>
            <div className={dataItemClass}>
              <span className={dataLabelClass}>Application</span>
              <select
                aria-label="Launcher application"
                className={selectClass}
                value={settings?.selectedLauncherId ?? ""}
                style={{
                  backgroundImage:
                    'url("data:image/svg+xml;utf8,<svg fill=\\"none\\" stroke=\\"%239ca3af\\" viewBox=\\"0 0 24 24\\" xmlns=\\"http://www.w3.org/2000/svg\\"><path stroke-linecap=\\"round\\" stroke-linejoin=\\"round\\" stroke-width=\\"2\\" d=\\"M19 9l-7 7-7-7\\"></path></svg>")',
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "right 14px center",
                  backgroundSize: "16px",
                }}
                onChange={(event) =>
                  void updateLauncherSelection(event.target.value)
                }
              >
                <option value="">No launcher selected</option>
                {launchers
                  .filter((candidate) => candidate.id !== "custom")
                  .map((candidate) => (
                    <option
                      key={`${candidate.id}:${candidate.path}`}
                      value={candidate.id}
                    >
                      {candidate.name}
                    </option>
                  ))}
                <option value="custom">Custom path</option>
              </select>
            </div>

            {settings?.selectedLauncherId === "custom" ? (
              <div className={dataItemClass}>
                <span className={dataLabelClass}>Custom Bin Path</span>
                <div style={{ display: "grid", gap: "8px" }}>
                  <input
                    aria-label="Custom launcher path"
                    className={inputBaseClass}
                    type="text"
                    value={settings.customLauncherPath ?? ""}
                    placeholder="/Applications/Minecraft.app or C:\\...\\MinecraftLauncher.exe"
                    onChange={(event) =>
                      void updateCustomPath(event.target.value)
                    }
                  />
                  <Button
                    className={ghostButtonClass}
                    onClick={() => void pickManualLauncherFromSettings()}
                    disabled={isActionBusy("settings:pickLauncherPath")}
                  >
                    {isActionBusy("settings:pickLauncherPath")
                      ? "Picking..."
                      : "Pick Launcher Path"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border-l-brand-indigo rounded-md border-l-[3px] bg-[rgba(255,255,255,0.03)] p-3">
                <p
                  className={subtitleClass}
                  style={{ margin: 0, fontSize: "0.8rem" }}
                >
                  Choosing a managed launcher (like Prism) allows the app to
                  automatically discover your instance directories and handle
                  icon sync.
                </p>
              </div>
            )}
          </div>
        </Card>

        <Card className={panelCardClass}>
          <h3 className={h3Class}>Paths</h3>
          <div className={dataListClass}>
            <div className={dataItemClass}>
              <span className={dataLabelClass}>Sync Base Root</span>
              <div className={dataValueClass}>
                {instance?.instanceRoot ?? "--"}
              </div>
            </div>

            <div className={dataItemClass}>
              <span className={dataLabelClass}>Managed Game Dir</span>
              <div className={dataValueClass}>
                {instance?.minecraftDir ?? "--"}
              </div>
            </div>

            <div className={dataItemClass}>
              <span className={dataLabelClass}>Live Game Dir</span>
              <div className={dataValueClass}>
                {versionReadiness?.liveMinecraftRoot ?? "--"}
              </div>
            </div>

            <Details
              className={detailsClass}
              summary="Advanced: Override Live Directory"
            >
              <p
                className={subtitleClass}
                style={{
                  fontSize: "0.75rem",
                  marginBottom: "8px",
                  marginTop: 0,
                }}
              >
                By default, the sync tool targets the standard data folder of
                your chosen launcher. Specify an absolute path below to force a
                different live directory.
              </p>
              <input
                aria-label="Minecraft data folder override"
                className={inputBaseClass}
                type="text"
                value={settings?.minecraftRootOverride ?? ""}
                placeholder="Leave empty for default launcher dir"
                onChange={(event) =>
                  settings
                    ? void saveSettings({
                        ...settings,
                        minecraftRootOverride:
                          event.target.value.trim() || null,
                      })
                    : undefined
                }
              />
              <div className={actionsRowClass}>
                <Button
                  className={ghostButtonClass}
                  onClick={() => void pickMinecraftRootFromSettings()}
                  disabled={isActionBusy("settings:pickMinecraftPath")}
                >
                  {isActionBusy("settings:pickMinecraftPath")
                    ? "Picking..."
                    : "Pick Dir"}
                </Button>
                <Button
                  className={ghostButtonClass}
                  onClick={() => void refreshVersionReadiness()}
                >
                  Refresh
                </Button>
              </div>
              <p
                className={subtitleClass}
                style={{ fontSize: "0.75rem", marginTop: "4px" }}
              >
                Ready:{" "}
                {versionReadiness?.foundInMinecraftRootDir ? "YES" : "NO"} |
                Allowlisted: {versionReadiness?.allowlisted ? "YES" : "NO"}
              </p>
            </Details>
          </div>
        </Card>
      </div>
    </div>
  );
}
