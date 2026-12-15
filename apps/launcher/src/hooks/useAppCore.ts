import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getVersion as getAppVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { SyncPlan } from "@minerelay/shared";

const LEGACY_SERVER_ID = import.meta.env.VITE_SERVER_ID ?? "mvl";
const APP_NAME = import.meta.env.VITE_APP_NAME ?? "MineRelay";
const BUNDLED_APP_VERSION = __APP_VERSION__;
const LAUNCHER_STREAM_RETRY_DELAY_MS = 30_000;
const LAUNCHER_STREAM_MAX_RETRIES = 3;
const AUTO_UPDATE_SLOW_MIN_INTERVAL_MS = 2 * 60 * 60 * 1000;
const SLOW_SYNC_AVG_THRESHOLD_MS = 20_000;

type PairingLinkAppliedEvent = {
  url: string;
  apiBaseUrl: string | null;
};

type ContextMenuState = {
  x: number;
  y: number;
};

import {
  type ScreenState,
  type InstallMode,
  type OnboardingStep,
  type GameSessionPhase,
  type WorkspaceView,
  type AppSettings,
  type LauncherCandidate,
  type LauncherAccountServer,
  type LauncherAccountServersResponse,
  type LauncherAccountSession,
  type LauncherDetectionResult,
  type SyncProgressEvent,
  type InstanceState,
  type VersionReadiness,
  type OpenLauncherResponse,
  type GameSessionStatus,
  type ToastMessage,
  type MinecraftRootStatus,
  type FabricRuntimeStatus,
  type SyncApplyResponse,
  type SyncApplyOptions,
  type SyncCycleOptions,
  type AppCloseResponse,
  type AppPerformanceProfile,
  type LauncherUpdateStatus,
  type LauncherUpdateInstallResponse,
  type CatalogSnapshot,
  type LauncherServerControlsState,
  type LauncherServerStatus,
  type DiskConflictReport,
  type FixConflictsResult,
} from "../types";

import type { CloseModalVariant } from "../components/CloseModal";

import {
  bytesToHuman,
  formatEta,
  formatTime,
  formatDateTime,
  onboardingRequired,
  ONBOARDING_VERSION,
  formatLauncherUpdateCommandError,
} from "../utils";

function resolvePreferredLauncherId(
  detected: LauncherCandidate[],
  selectedLauncherId: string | null,
  customLauncherPath: string | null,
): string | null {
  if (selectedLauncherId === "custom" && customLauncherPath?.trim()) {
    return "custom";
  }

  if (
    selectedLauncherId &&
    detected.some((candidate) => candidate.id === selectedLauncherId)
  ) {
    return selectedLauncherId;
  }

  const detectedLaunchers = detected.filter(
    (candidate) => candidate.id !== "custom",
  );

  if (detectedLaunchers.some((candidate) => candidate.id === "prism")) {
    return "prism";
  }

  if (detectedLaunchers.some((candidate) => candidate.id === "official")) {
    return "official";
  }

  return detectedLaunchers[0]?.id ?? null;
}

export function useAppCore() {
  const currentWindow = getCurrentWindow();
  const isSetupWindow = currentWindow.label === "setup";
  const isCompactWindow = currentWindow.label === "main";

  const [screen, setScreen] = useState<ScreenState>("booting");
  const [isChecking, setIsChecking] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [launchers, setLaunchers] = useState<LauncherCandidate[]>([]);
  const [instance, setInstance] = useState<InstanceState | null>(null);
  const [sessionStatus, setSessionStatus] = useState<GameSessionStatus>({
    phase: "idle",
    liveMinecraftDir: null,
    launcherId: null,
    sessionId: null,
    startedAt: null,
  });
  const [versionReadiness, setVersionReadiness] =
    useState<VersionReadiness | null>(null);
  const [catalog, setCatalog] = useState<CatalogSnapshot | null>(null);
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const [sync, setSync] = useState<SyncProgressEvent>({
    phase: "idle",
    completedBytes: 0,
    totalBytes: 0,
    speedBps: 0,
  });

  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [launcherUpdate, setLauncherUpdate] =
    useState<LauncherUpdateStatus | null>(null);
  const [launcherAppVersion, setLauncherAppVersion] = useState<string | null>(
    BUNDLED_APP_VERSION,
  );
  const [isCheckingLauncherUpdate, setIsCheckingLauncherUpdate] =
    useState(false);
  const [isInstallingLauncherUpdate, setIsInstallingLauncherUpdate] =
    useState(false);
  const [launcherUpdateNotice, setLauncherUpdateNotice] = useState<
    string | null
  >(null);
  const [launcherServerControls, setLauncherServerControls] =
    useState<LauncherServerControlsState | null>(null);
  const [launcherAccountSession, setLauncherAccountSession] =
    useState<LauncherAccountSession | null>(null);
  const [launcherAccountServers, setLauncherAccountServers] = useState<
    LauncherAccountServer[]
  >([]);
  const [waitingForLauncherPairLink, setWaitingForLauncherPairLink] =
    useState(false);
  const [isServerActionBusy, setIsServerActionBusy] = useState(false);
  const [launcherStreamStatus, setLauncherStreamStatus] = useState<
    "connected" | "retrying" | "disconnected"
  >("connected");
  const [launcherStreamRetryCount, setLauncherStreamRetryCount] = useState(0);
  const [launcherStreamRetryCountdownSec, setLauncherStreamRetryCountdownSec] =
    useState(0);

  const [lastCheckAt, setLastCheckAt] = useState<Date | null>(null);
  const [nextCheckAt, setNextCheckAt] = useState<Date | null>(null);
  const [performanceProfile, setPerformanceProfile] =
    useState<AppPerformanceProfile | null>(null);
  const [syncAvgMs, setSyncAvgMs] = useState(0);
  const [actionBusy, setActionBusy] = useState<Record<string, boolean>>({});

  const [wizardActive, setWizardActive] = useState(false);
  const [wizardStep, setWizardStep] = useState<OnboardingStep>("source");
  const [activeView, setActiveView] = useState<WorkspaceView>("overview");
  const [wizardProgress, setWizardProgress] = useState(0);
  const [wizardDetection, setWizardDetection] =
    useState<LauncherDetectionResult | null>(null);
  const [wizardSelectedLauncherId, setWizardSelectedLauncherId] = useState("");
  const [wizardManualLauncherPath, setWizardManualLauncherPath] = useState("");
  const [wizardMinecraftRootPath, setWizardMinecraftRootPath] = useState("");
  const [wizardMinecraftRootStatus, setWizardMinecraftRootStatus] =
    useState<MinecraftRootStatus | null>(null);
  const [wizardRuntimeStatus, setWizardRuntimeStatus] =
    useState<FabricRuntimeStatus | null>(null);
  const [wizardSyncing, setWizardSyncing] = useState(false);

  const [probePlaying, setProbePlaying] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [brokenLogoUrls, setBrokenLogoUrls] = useState<Record<string, true>>(
    {},
  );
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closeModalVariant, setCloseModalVariant] =
    useState<CloseModalVariant>("normal");
  const [diskConflictReport, setDiskConflictReport] =
    useState<DiskConflictReport | null>(null);
  const [fixConflictsResult, setFixConflictsResult] =
    useState<FixConflictsResult | null>(null);

  const cycleInFlight = useRef(false);
  const checkingLauncherUpdateRef = useRef(false);
  const installingLauncherUpdateRef = useRef(false);
  const isPlayingRef = useRef(false);
  const toastCounterRef = useRef(0);
  const launcherStreamRetryCountRef = useRef(0);
  const launcherStreamRetryTimerRef = useRef<number | null>(null);
  const launcherStreamRetryCountdownRef = useRef<number | null>(null);
  const launcherPermissionRemovedNotifiedRef = useRef(false);
  const launcherServerAccessGrantedRef = useRef(false);
  const devtoolsUnlockActiveRef = useRef(false);
  const devtoolsUnlockBufferRef = useRef("");
  const devtoolsUnlockTimeoutRef = useRef<number | null>(null);
  const lastAutoUpdateCheckAtRef = useRef(0);
  const actionBusyRef = useRef<Record<string, boolean>>({});

  const hasLauncherServerPermission = useCallback(
    (controls: LauncherServerControlsState | null) => {
      if (!controls) {
        return false;
      }
      const permissions = controls.permissions;
      return (
        permissions.canViewStatus ||
        permissions.canViewOnlinePlayers ||
        permissions.canStartServer ||
        permissions.canStopServer ||
        permissions.canRestartServer
      );
    },
    [],
  );

  const adaptiveSlowMode = useMemo(() => {
    const backendSlow = performanceProfile?.mode === "slow";
    const runtimeSlow = syncAvgMs >= SLOW_SYNC_AVG_THRESHOLD_MS;
    return backendSlow || runtimeSlow;
  }, [performanceProfile?.mode, syncAvgMs]);

  const refreshPerformanceProfile = useCallback(async () => {
    try {
      const profile = await invoke<AppPerformanceProfile>(
        "app_performance_profile",
      );
      setPerformanceProfile(profile);
    } catch {
      setPerformanceProfile(null);
    }
  }, []);

  const runLockedAction = useCallback(
    async <T>(
      key: string,
      action: () => Promise<T>,
    ): Promise<T | undefined> => {
      if (actionBusyRef.current[key]) {
        return undefined;
      }

      actionBusyRef.current[key] = true;
      setActionBusy((current) => ({ ...current, [key]: true }));

      try {
        return await action();
      } finally {
        actionBusyRef.current[key] = false;
        setActionBusy((current) => ({ ...current, [key]: false }));
      }
    },
    [],
  );

  const isActionBusy = useCallback(
    (key: string) => Boolean(actionBusy[key]),
    [actionBusy],
  );

  const activeServerId = useMemo(
    () =>
      settings?.selectedServerId ??
      launcherAccountSession?.selectedServer.id ??
      "",
    [launcherAccountSession?.selectedServer.id, settings?.selectedServerId],
  );

  const requireActiveServerId = useCallback(() => {
    const serverId = activeServerId.trim();
    if (!serverId) {
      throw new Error(
        "Login required. Sign in in browser and select a playable server.",
      );
    }
    return serverId;
  }, [activeServerId]);

  const progressPercent = useMemo(() => {
    if (sync.totalBytes <= 0) {
      return 0;
    }
    return Math.min(
      100,
      Math.round((sync.completedBytes / sync.totalBytes) * 100),
    );
  }, [sync.completedBytes, sync.totalBytes]);
  const hasSyncTotal = sync.totalBytes > 0;
  const syncHasUnknownTotal =
    !hasSyncTotal && sync.phase === "downloading" && sync.completedBytes > 0;
  const isSyncing =
    sync.phase === "downloading" ||
    sync.phase === "committing" ||
    sync.phase === "planning";
  const syncBytesLabel = hasSyncTotal
    ? `${bytesToHuman(sync.completedBytes)} / ${bytesToHuman(sync.totalBytes)}`
    : sync.completedBytes > 0
      ? `${bytesToHuman(sync.completedBytes)} / --`
      : "0 B / --";

  const isApiSourceMode = Boolean(launcherAccountSession?.authenticated);

  const hasFancyMenuMod = catalog?.fancyMenuPresent ?? false;
  const fancyMenuMode = catalog?.fancyMenuMode ?? "simple";
  const hasFancyMenuCustomBundle =
    catalog?.fancyMenuCustomBundlePresent ?? false;
  const sessionActive = sessionStatus.phase !== "idle";
  const isPlaying = sessionStatus.phase === "playing";
  const compactPlaying = sessionActive;
  const serverInitial =
    (
      catalog?.serverName ??
      settings?.selectedServerName ??
      launcherAccountSession?.selectedServer.name ??
      LEGACY_SERVER_ID
    )
      .trim()
      .charAt(0)
      .toUpperCase() || "S";

  const markLogoAsBroken = useCallback((url?: string) => {
    if (!url) {
      return;
    }
    setBrokenLogoUrls((current) => {
      if (current[url]) {
        return current;
      }
      return {
        ...current,
        [url]: true,
      };
    });
  }, []);

  const canRenderLogo = !!catalog?.logoUrl && !brokenLogoUrls[catalog.logoUrl];

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const pushToast = useCallback((tone: "error" | "hint", text: string) => {
    const id = toastCounterRef.current + 1;
    toastCounterRef.current = id;
    setToasts((current) => [...current, { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    if (!error) {
      return;
    }
    pushToast("error", error);
    setError(null);
  }, [error, pushToast]);

  useEffect(() => {
    if (!hint) {
      return;
    }
    pushToast("hint", hint);
    setHint(null);
  }, [hint, pushToast]);

  useEffect(() => {
    const onWindowError = (event: ErrorEvent) => {
      const message = event.message || "Unknown window error";
      const details = [
        event.filename ? `file=${event.filename}` : null,
        event.lineno ? `line=${event.lineno}` : null,
        event.colno ? `col=${event.colno}` : null,
      ]
        .filter(Boolean)
        .join(" ");

      void invoke("app_log_client_exception", {
        source: "window.error",
        message,
        details: details || undefined,
      }).catch(() => undefined);
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        reason instanceof Error
          ? reason.message
          : typeof reason === "string"
            ? reason
            : JSON.stringify(reason ?? "Unhandled rejection");

      void invoke("app_log_client_exception", {
        source: "window.unhandledrejection",
        message,
      }).catch(() => undefined);
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  useEffect(() => {
    const clearUnlockTimeout = () => {
      if (devtoolsUnlockTimeoutRef.current !== null) {
        window.clearTimeout(devtoolsUnlockTimeoutRef.current);
        devtoolsUnlockTimeoutRef.current = null;
      }
    };

    const cancelUnlock = (message?: string) => {
      clearUnlockTimeout();
      devtoolsUnlockActiveRef.current = false;
      devtoolsUnlockBufferRef.current = "";
      if (message) {
        setHint(message);
      }
    };

    const startUnlock = () => {
      clearUnlockTimeout();
      devtoolsUnlockActiveRef.current = true;
      devtoolsUnlockBufferRef.current = "";
      setHint(
        "Devtools unlock active: type secret command, then press Enter. Press Esc to cancel.",
      );
      devtoolsUnlockTimeoutRef.current = window.setTimeout(() => {
        cancelUnlock("Devtools unlock timed out.");
      }, 12_000);
    };

    const onSecretDevtoolsShortcut = (event: KeyboardEvent) => {
      const isUnlockCombo =
        (event.ctrlKey || event.metaKey) &&
        event.altKey &&
        event.shiftKey &&
        event.code === "KeyD";

      if (devtoolsUnlockActiveRef.current) {
        if (event.key === "Escape") {
          event.preventDefault();
          cancelUnlock("Devtools unlock canceled.");
          return;
        }

        if (event.key === "Enter") {
          event.preventDefault();
          const secretCommand = devtoolsUnlockBufferRef.current.trim();
          if (!secretCommand) {
            cancelUnlock("Devtools unlock canceled.");
            return;
          }

          cancelUnlock();
          void invoke("app_open_devtools_secret", { secretCommand })
            .then(() => {
              setHint("Devtools opened.");
            })
            .catch((cause) => {
              setError(cause instanceof Error ? cause.message : String(cause));
            });
          return;
        }

        if (event.key === "Backspace") {
          event.preventDefault();
          devtoolsUnlockBufferRef.current =
            devtoolsUnlockBufferRef.current.slice(0, -1);
          return;
        }

        if (event.key.length === 1 && !event.metaKey && !event.ctrlKey) {
          event.preventDefault();
          devtoolsUnlockBufferRef.current += event.key;
        }
        return;
      }

      if (!isUnlockCombo) {
        return;
      }

      event.preventDefault();
      startUnlock();
    };

    window.addEventListener("keydown", onSecretDevtoolsShortcut);
    return () => {
      cancelUnlock();
      window.removeEventListener("keydown", onSecretDevtoolsShortcut);
    };
  }, []);

  const saveSettings = useCallback(async (next: AppSettings) => {
    const persisted = await invoke<AppSettings>("settings_set", {
      settingsPayload: next,
    });
    setSettings(persisted);
  }, []);

  const loadSettingsAndLaunchers = useCallback(async () => {
    const current = await invoke<AppSettings>("settings_get");
    const detected = await invoke<LauncherCandidate[]>("launcher_detect");

    const resolvedLauncherId = resolvePreferredLauncherId(
      detected,
      current.selectedLauncherId,
      current.customLauncherPath,
    );
    const merged =
      resolvedLauncherId === current.selectedLauncherId
        ? current
        : {
            ...current,
            selectedLauncherId: resolvedLauncherId,
          };

    if (resolvedLauncherId !== current.selectedLauncherId) {
      await saveSettings(merged);
    } else {
      setSettings(merged);
    }

    setLaunchers(detected);
    return { settings: merged, launchers: detected };
  }, [saveSettings]);

  const refreshSessionStatus = useCallback(async () => {
    const status = await invoke<GameSessionStatus>("session_status_get");
    setSessionStatus(status);
    return status;
  }, []);

  const refreshLauncherAccountSession = useCallback(async () => {
    try {
      const session = await invoke<LauncherAccountSession>(
        "launcher_account_session_get",
      );
      setLauncherAccountSession(session);
      return session;
    } catch {
      setLauncherAccountSession(null);
      return null;
    }
  }, []);

  const refreshLauncherAccountServers = useCallback(async () => {
    try {
      const payload = await invoke<LauncherAccountServersResponse>(
        "launcher_account_servers_get",
      );
      setLauncherAccountServers(payload.servers ?? []);
      return payload.servers ?? [];
    } catch {
      setLauncherAccountServers([]);
      return [];
    }
  }, []);

  const refreshLauncherServerControls = useCallback(async () => {
    if (!isApiSourceMode) {
      setLauncherServerControls(null);
      return null;
    }

    try {
      const next = await invoke<LauncherServerControlsState>(
        "launcher_server_controls_get",
      );
      launcherPermissionRemovedNotifiedRef.current = false;
      launcherServerAccessGrantedRef.current =
        hasLauncherServerPermission(next);
      setLauncherServerControls(
        launcherServerAccessGrantedRef.current ? next : null,
      );
      return next;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      const lowered = message.toLowerCase();
      const permissionRemoved =
        lowered.includes("forbidden") ||
        lowered.includes("permission") ||
        lowered.includes("status access is disabled") ||
        lowered.includes("access is disabled") ||
        lowered.includes("403");

      if (permissionRemoved) {
        setLauncherServerControls(null);
        setLauncherStreamStatus("connected");
        setLauncherStreamRetryCount(0);
        setLauncherStreamRetryCountdownSec(0);
        launcherStreamRetryCountRef.current = 0;
        void invoke("launcher_server_stream_stop");
        if (
          launcherServerAccessGrantedRef.current &&
          !launcherPermissionRemovedNotifiedRef.current
        ) {
          launcherPermissionRemovedNotifiedRef.current = true;
          setHint("Permission removed");
        }
        launcherServerAccessGrantedRef.current = false;
        return null;
      }

      setLauncherServerControls(
        (current) =>
          current ?? {
            enabled: false,
            reason: message,
            permissions: {
              canViewStatus: false,
              canViewOnlinePlayers: false,
              canStartServer: false,
              canStopServer: false,
              canRestartServer: false,
            },
            selectedServer: null,
          },
      );
      return null;
    }
  }, [hasLauncherServerPermission, isApiSourceMode]);

  const runLauncherServerAction = useCallback(
    async (action: "start" | "stop" | "restart") => {
      if (!isApiSourceMode || isServerActionBusy) {
        return;
      }

      setIsServerActionBusy(true);
      try {
        const next = await invoke<LauncherServerControlsState>(
          "launcher_server_action",
          { action },
        );
        setLauncherServerControls(next);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setIsServerActionBusy(false);
      }
    },
    [isApiSourceMode, isServerActionBusy],
  );

  const clearLauncherStreamRetryTimers = useCallback(() => {
    if (launcherStreamRetryTimerRef.current !== null) {
      window.clearTimeout(launcherStreamRetryTimerRef.current);
      launcherStreamRetryTimerRef.current = null;
    }
    if (launcherStreamRetryCountdownRef.current !== null) {
      window.clearInterval(launcherStreamRetryCountdownRef.current);
      launcherStreamRetryCountdownRef.current = null;
    }
  }, []);

  const resetLauncherStreamConnectionState = useCallback(() => {
    clearLauncherStreamRetryTimers();
    launcherStreamRetryCountRef.current = 0;
    setLauncherStreamStatus("connected");
    setLauncherStreamRetryCount(0);
    setLauncherStreamRetryCountdownSec(0);
  }, [clearLauncherStreamRetryTimers]);

  const handleLauncherStreamDisconnected = useCallback(
    (message: string) => {
      const lowered = message.toLowerCase();
      const permissionRemoved =
        lowered.includes("forbidden") ||
        lowered.includes("permission") ||
        lowered.includes("status access is disabled") ||
        lowered.includes("access is disabled") ||
        lowered.includes("403");

      if (permissionRemoved) {
        clearLauncherStreamRetryTimers();
        setLauncherServerControls(null);
        setLauncherStreamStatus("connected");
        setLauncherStreamRetryCount(0);
        setLauncherStreamRetryCountdownSec(0);
        launcherStreamRetryCountRef.current = 0;
        void invoke("launcher_server_stream_stop");
        if (
          launcherServerAccessGrantedRef.current &&
          !launcherPermissionRemovedNotifiedRef.current
        ) {
          launcherPermissionRemovedNotifiedRef.current = true;
          setHint("Permission removed");
        }
        launcherServerAccessGrantedRef.current = false;
        return;
      }

      void invoke("launcher_server_stream_stop");
      setLauncherServerControls((current) =>
        current
          ? {
              ...current,
              enabled: false,
              reason: "Lost connection to server stream.",
            }
          : current,
      );

      clearLauncherStreamRetryTimers();

      const nextAttempt = launcherStreamRetryCountRef.current + 1;
      if (nextAttempt > LAUNCHER_STREAM_MAX_RETRIES) {
        setLauncherStreamStatus("disconnected");
        setLauncherStreamRetryCountdownSec(0);
        return;
      }

      launcherStreamRetryCountRef.current = nextAttempt;
      setLauncherStreamStatus("retrying");
      setLauncherStreamRetryCount(nextAttempt);
      setLauncherStreamRetryCountdownSec(
        Math.floor(LAUNCHER_STREAM_RETRY_DELAY_MS / 1000),
      );

      launcherStreamRetryCountdownRef.current = window.setInterval(() => {
        setLauncherStreamRetryCountdownSec((current) => {
          if (current <= 1) {
            if (launcherStreamRetryCountdownRef.current !== null) {
              window.clearInterval(launcherStreamRetryCountdownRef.current);
              launcherStreamRetryCountdownRef.current = null;
            }
            return 0;
          }
          return current - 1;
        });
      }, 1000);

      launcherStreamRetryTimerRef.current = window.setTimeout(() => {
        launcherStreamRetryTimerRef.current = null;
        void invoke("launcher_server_stream_start").catch((cause) => {
          handleLauncherStreamDisconnected(
            cause instanceof Error ? cause.message : String(cause),
          );
        });
      }, LAUNCHER_STREAM_RETRY_DELAY_MS);
    },
    [clearLauncherStreamRetryTimers],
  );

  const retryLauncherServerStreamNow = useCallback(() => {
    if (!isApiSourceMode) {
      return;
    }

    clearLauncherStreamRetryTimers();
    launcherStreamRetryCountRef.current = 0;
    setLauncherStreamStatus("retrying");
    setLauncherStreamRetryCount(0);
    setLauncherStreamRetryCountdownSec(0);

    void invoke("launcher_server_stream_stop").finally(() => {
      void invoke("launcher_server_stream_start").catch((cause) => {
        handleLauncherStreamDisconnected(
          cause instanceof Error ? cause.message : String(cause),
        );
      });
    });
  }, [
    clearLauncherStreamRetryTimers,
    handleLauncherStreamDisconnected,
    isApiSourceMode,
  ]);

  const refreshVersionReadiness = useCallback(async () => {
    const serverId = requireActiveServerId();
    const readiness = await invoke<VersionReadiness>(
      "instance_check_version_readiness",
      { serverId },
    );
    setVersionReadiness(readiness);
    return readiness;
  }, [requireActiveServerId]);

  const fallbackVersionReadiness = useCallback(
    (guidance: string): VersionReadiness => ({
      minecraftVersion: "--",
      loader: "--",
      loaderVersion: "--",
      managedMinecraftDir: "--",
      liveMinecraftRoot: "--",
      minecraftRoot: "--",
      foundInMinecraftRootDir: false,
      usingOverrideRoot: false,
      allowlisted: false,
      allowedMinecraftVersions: [],
      expectedFabricVersionId: "--",
      expectedManagedVersionId: "--",
      managedVersionPresent: false,
      guidance,
    }),
    [],
  );

  const refreshDashboardState = useCallback(async () => {
    const serverId = requireActiveServerId();
    const [instanceState, readiness, snapshot] = await Promise.all([
      invoke<InstanceState>("instance_get_state", { serverId }),
      invoke<VersionReadiness>("instance_check_version_readiness", {
        serverId,
      }),
      invoke<CatalogSnapshot>("profile_catalog_snapshot", {
        serverId,
      }),
    ]);

    setInstance(instanceState);
    setVersionReadiness(readiness);
    setCatalog(snapshot);

    if (snapshot.hasUpdates) {
      const syncPlan = await invoke<SyncPlan>("sync_plan", {
        serverId,
      });
      setPlan(syncPlan);
    } else {
      setPlan(null);
    }

    const now = new Date();
    setLastCheckAt(now);
    setNextCheckAt(null);

    return snapshot;
  }, [requireActiveServerId]);

  const executeSyncApply = useCallback(
    async (options?: SyncApplyOptions) => {
      if (sessionActive) {
        throw new Error("Cannot sync during active play session.");
      }

      const showSyncScreen = options?.showSyncScreen ?? true;
      if (showSyncScreen) {
        setScreen("syncing");
      }
      setSync({
        phase: "planning",
        completedBytes: 0,
        totalBytes: 0,
        speedBps: 0,
      });

      const serverId = requireActiveServerId();
      const response = await invoke<SyncApplyResponse>("sync_apply", {
        serverId,
      });

      if (response.modUpdatesDownloaded > 0) {
        setHint(
          `${response.serverName}: ${response.modUpdatesDownloaded} mod updates downloaded.`,
        );
      } else {
        setHint(`Sync applied to profile version ${response.appliedVersion}.`);
      }

      return response;
    },
    [requireActiveServerId, sessionActive],
  );

  const installLauncherUpdate = useCallback(
    async (availableVersion?: string): Promise<boolean> => {
      if (installingLauncherUpdateRef.current) {
        return false;
      }

      if (isPlayingRef.current) {
        const message =
          "Finish current play session before installing launcher updates.";
        setLauncherUpdateNotice(message);
        setHint(message);
        return false;
      }

      installingLauncherUpdateRef.current = true;
      setIsInstallingLauncherUpdate(true);
      setLauncherUpdateNotice(
        availableVersion
          ? `Preparing launcher update ${availableVersion}...`
          : "Preparing launcher update...",
      );
      setHint(
        availableVersion
          ? `Downloading launcher update ${availableVersion}...`
          : "Downloading launcher update...",
      );

      try {
        const result = await invoke<LauncherUpdateInstallResponse>(
          "launcher_update_install",
        );
        setHint(result.message);
        setLauncherUpdateNotice(result.message);
        setLauncherUpdate((current) =>
          current
            ? {
                ...current,
                available: false,
                latestVersion: result.version ?? current.latestVersion,
              }
            : current,
        );
        return result.updated;
      } catch (cause) {
        const message = formatLauncherUpdateCommandError(cause, "install");
        setLauncherUpdateNotice(message);
        setHint(message);
        return false;
      } finally {
        installingLauncherUpdateRef.current = false;
        setIsInstallingLauncherUpdate(false);
      }
    },
    [],
  );

  const checkLauncherUpdate = useCallback(
    async (autoInstall: boolean, suppressErrors = false): Promise<boolean> => {
      if (autoInstall) {
        if (cycleInFlight.current) {
          return false;
        }

        if (launcherStreamStatus !== "connected") {
          setLauncherUpdateNotice(
            "Update check deferred until server connection is stable.",
          );
          return false;
        }

        if (
          adaptiveSlowMode &&
          Date.now() - lastAutoUpdateCheckAtRef.current <
            AUTO_UPDATE_SLOW_MIN_INTERVAL_MS
        ) {
          return false;
        }
      }

      if (
        checkingLauncherUpdateRef.current ||
        installingLauncherUpdateRef.current
      ) {
        return false;
      }

      checkingLauncherUpdateRef.current = true;
      setIsCheckingLauncherUpdate(true);
      setLauncherUpdateNotice("Checking launcher updates...");

      try {
        const status = await invoke<LauncherUpdateStatus>(
          "launcher_update_check",
        );
        setLauncherUpdate(status);

        if (!status.available) {
          const message = `Launcher is up to date (${status.currentVersion}).`;
          setLauncherUpdateNotice(message);
          if (!suppressErrors) {
            setHint(message);
          }
          return false;
        }

        if (!autoInstall) {
          const message = `Launcher update ${status.latestVersion ?? "available"} is ready to install.`;
          setLauncherUpdateNotice(message);
          setHint(
            `Launcher update ${status.latestVersion ?? "available"} detected. Click Download & Install.`,
          );
          return true;
        }

        return installLauncherUpdate(status.latestVersion ?? undefined);
      } catch (cause) {
        console.error("launcher_update_check failed", cause);
        setLauncherUpdate(
          (current) =>
            current ?? {
              currentVersion: launcherAppVersion ?? "unknown",
              latestVersion: null,
              available: false,
              body: null,
              pubDate: null,
            },
        );
        const message = formatLauncherUpdateCommandError(cause, "check");
        setLauncherUpdateNotice(message);
        if (!suppressErrors) {
          setHint(message);
        }
        return false;
      } finally {
        if (autoInstall) {
          lastAutoUpdateCheckAtRef.current = Date.now();
        }
        checkingLauncherUpdateRef.current = false;
        setIsCheckingLauncherUpdate(false);
      }
    },
    [
      adaptiveSlowMode,
      installLauncherUpdate,
      launcherAppVersion,
      launcherStreamStatus,
    ],
  );

  const runSyncCycle = useCallback(
    async (autoApply: boolean, options?: SyncCycleOptions) => {
      if (cycleInFlight.current) {
        return;
      }

      const cycleStartedAt = Date.now();

      cycleInFlight.current = true;
      setIsChecking(true);
      setError(null);

      try {
        const snapshot = await refreshDashboardState();

        if (
          autoApply &&
          !sessionActive &&
          (snapshot.hasUpdates || snapshot.fancyMenuEnabled)
        ) {
          const isInitialSync = snapshot.localVersion === null;
          const showSyncScreen =
            !(options?.suppressSyncScreen ?? false) &&
            !(autoApply && isInitialSync);
          await executeSyncApply({ showSyncScreen });
          await refreshDashboardState();
        }

        setScreen("ready");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
        setScreen("ready");
      } finally {
        const elapsedMs = Date.now() - cycleStartedAt;
        setSyncAvgMs((current) =>
          current <= 0
            ? elapsedMs
            : Math.round(current * 0.75 + elapsedMs * 0.25),
        );
        setIsChecking(false);
        cycleInFlight.current = false;
      }
    },
    [executeSyncApply, refreshDashboardState, sessionActive],
  );

  const checkDiskConflicts = useCallback(async () => {
    await runLockedAction("disk:checkConflicts", async () => {
      setError(null);
      setFixConflictsResult(null);
      const serverId = requireActiveServerId();
      const report = await invoke<DiskConflictReport>(
        "sync_check_disk_conflicts",
        {
          serverId,
          minecraftDir: sessionStatus.liveMinecraftDir ?? undefined,
        },
      );
      setDiskConflictReport(report);
    });
  }, [requireActiveServerId, runLockedAction, sessionStatus.liveMinecraftDir]);

  const fixDiskConflicts = useCallback(async () => {
    await runLockedAction("disk:fixConflicts", async () => {
      setError(null);
      const serverId = requireActiveServerId();
      const result = await invoke<FixConflictsResult>(
        "sync_fix_disk_conflicts",
        {
          serverId,
          minecraftDir: sessionStatus.liveMinecraftDir ?? undefined,
        },
      );
      setFixConflictsResult(result);
      setDiskConflictReport(null);
      if (result.missingCount > 0) {
        await runSyncCycle(false);
      }
    });
  }, [
    requireActiveServerId,
    runLockedAction,
    runSyncCycle,
    sessionStatus.liveMinecraftDir,
  ]);

  const dismissDiskConflictReport = useCallback(() => {
    setDiskConflictReport(null);
  }, []);

  const dismissFixConflictsResult = useCallback(() => {
    setFixConflictsResult(null);
  }, []);

  const startWizardDetection = useCallback(async () => {
    await runLockedAction("wizard:detect", async () => {
      setError(null);
      setWizardProgress(0);
      setWizardDetection(null);

      const detectionTimeoutMs = /Windows/.test(navigator.userAgent)
        ? 2_000
        : 5_000;

      const started = Date.now();
      const timer = window.setInterval(() => {
        const elapsed = Date.now() - started;
        const pct = Math.min(
          95,
          Math.round((elapsed / detectionTimeoutMs) * 95),
        );
        setWizardProgress(pct);
      }, 120);

      try {
        const [detected, rootStatus] = await Promise.all([
          invoke<LauncherDetectionResult>("launcher_detect_with_timeout", {
            timeoutMs: detectionTimeoutMs,
          }),
          invoke<MinecraftRootStatus>("minecraft_root_detect"),
        ]);

        setWizardDetection(detected);
        setLaunchers(detected.candidates);
        setWizardMinecraftRootStatus(rootStatus);
        setWizardMinecraftRootPath(rootStatus.path);
        setWizardProgress(100);

        const resolvedLauncherId = resolvePreferredLauncherId(
          detected.candidates,
          settings?.selectedLauncherId ?? null,
          settings?.customLauncherPath ?? null,
        );
        setWizardSelectedLauncherId(resolvedLauncherId ?? "custom");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        window.clearInterval(timer);
      }
    });
  }, [
    runLockedAction,
    settings?.customLauncherPath,
    settings?.selectedLauncherId,
  ]);

  const bootstrap = useCallback(async () => {
    try {
      setError(null);
      const localVersion = await getAppVersion().catch(() => null);
      setLauncherAppVersion(localVersion ?? BUNDLED_APP_VERSION);
      const loaded = await loadSettingsAndLaunchers();
      await refreshPerformanceProfile();
      await refreshSessionStatus();
      const accountSession = await refreshLauncherAccountSession();
      await refreshLauncherAccountServers();

      const hasSelectedServer = Boolean(
        loaded.settings.selectedServerId?.trim() ||
        accountSession?.selectedServer.id,
      );

      if (onboardingRequired(loaded.settings) || !hasSelectedServer) {
        if (isCompactWindow) {
          await invoke("app_open_setup_window");
        }
        setWizardActive(true);
        setWizardStep("source");
        setScreen("ready");
        return;
      }

      setWizardActive(false);
      await runSyncCycle(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setScreen("ready");
    }
  }, [
    isCompactWindow,
    loadSettingsAndLaunchers,
    refreshLauncherAccountServers,
    refreshLauncherAccountSession,
    refreshPerformanceProfile,
    refreshSessionStatus,
    runSyncCycle,
  ]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const listeners: UnlistenFn[] = [];

    const setup = async () => {
      listeners.push(
        await listen<SyncProgressEvent>("sync://progress", (event) => {
          setSync(event.payload);
        }),
        await listen<{ message: string; actionHint?: string }>(
          "sync://error",
          (event) => {
            setError(event.payload.message);
            setHint(event.payload.actionHint ?? null);
            setScreen("ready");
          },
        ),
        await listen<GameSessionStatus>("session://status", (event) => {
          setSessionStatus(event.payload);
        }),
        await listen<AppSettings>("settings://updated", (event) => {
          setSettings(event.payload);
          if (event.payload.selectedServerId?.trim()) {
            void refreshDashboardState();
            void refreshVersionReadiness().catch((cause) => {
              const message =
                cause instanceof Error ? cause.message : String(cause);
              setVersionReadiness(fallbackVersionReadiness(message));
              setError(message);
            });
          } else {
            setCatalog(null);
            setPlan(null);
            setVersionReadiness(null);
          }
        }),
        await listen<LauncherServerStatus>(
          "launcher-server://status",
          (event) => {
            launcherPermissionRemovedNotifiedRef.current = false;
            resetLauncherStreamConnectionState();
            setLauncherServerControls((current) => {
              if (!current) {
                return current;
              }
              return {
                ...current,
                enabled: true,
                reason: null,
                selectedServer: event.payload,
              };
            });
          },
        ),
        await listen<string>("launcher-server://error", (event) => {
          handleLauncherStreamDisconnected(event.payload);
        }),
      );
    };

    void setup();

    return () => {
      listeners.forEach((off) => off());
      clearLauncherStreamRetryTimers();
    };
  }, [
    clearLauncherStreamRetryTimers,
    fallbackVersionReadiness,
    handleLauncherStreamDisconnected,
    refreshDashboardState,
    refreshVersionReadiness,
    resetLauncherStreamConnectionState,
  ]);

  useEffect(() => {
    if (!isApiSourceMode) {
      setLauncherServerControls(null);
      launcherServerAccessGrantedRef.current = false;
      resetLauncherStreamConnectionState();
      void invoke("launcher_server_stream_stop");
      return;
    }

    resetLauncherStreamConnectionState();
    void refreshLauncherServerControls().then((controls) => {
      const allowSubscribe = hasLauncherServerPermission(controls);
      launcherServerAccessGrantedRef.current = allowSubscribe;
      if (allowSubscribe) {
        void invoke("launcher_server_stream_start");
      } else {
        void invoke("launcher_server_stream_stop");
      }
    });

    return () => {
      launcherServerAccessGrantedRef.current = false;
      clearLauncherStreamRetryTimers();
      void invoke("launcher_server_stream_stop");
    };
  }, [
    clearLauncherStreamRetryTimers,
    hasLauncherServerPermission,
    isApiSourceMode,
    refreshLauncherServerControls,
    resetLauncherStreamConnectionState,
  ]);

  const isWindows = /Windows/.test(navigator.userAgent);

  const handleContextMenuRefresh = useCallback(() => {
    setContextMenu(null);
    window.location.reload();
  }, []);

  useEffect(() => {
    if (!isWindows) {
      return;
    }

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      setContextMenu({ x: event.clientX, y: event.clientY });
    };

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-app-context-menu]")) {
        return;
      }
      setContextMenu(null);
    };

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setContextMenu(null);
      }
    };

    const hideMenu = () => {
      setContextMenu(null);
    };

    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onEscape);
    window.addEventListener("blur", hideMenu);
    window.addEventListener("scroll", hideMenu, true);

    return () => {
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onEscape);
      window.removeEventListener("blur", hideMenu);
      window.removeEventListener("scroll", hideMenu, true);
    };
  }, [isWindows]);

  const showCloseModal = useCallback((variant: CloseModalVariant) => {
    setCloseModalVariant(variant);
    setCloseModalOpen(true);
  }, []);

  const handleCloseModalQuit = useCallback(async () => {
    setCloseModalOpen(false);
    try {
      const result = await invoke<AppCloseResponse>("app_request_close");
      if (!result.closed) {
        pushToast(
          "error",
          result.reason ?? "Close request was blocked by an active session.",
        );
      }
    } catch (cause) {
      pushToast(
        "error",
        cause instanceof Error ? cause.message : String(cause),
      );
    }
  }, [pushToast]);

  const handleCloseModalKeepInBackground = useCallback(async () => {
    setCloseModalOpen(false);
    try {
      await invoke("app_keep_running_in_background");
    } catch (cause) {
      pushToast(
        "error",
        cause instanceof Error ? cause.message : String(cause),
      );
    }
  }, [pushToast]);

  const handleCloseModalCancel = useCallback(() => {
    setCloseModalOpen(false);
  }, []);

  const requestSystemCloseModal = useCallback(async () => {
    await invoke("app_keep_running_in_background");
  }, []);

  useEffect(() => {
    let unlistenCloseRequested: UnlistenFn | undefined;

    void currentWindow
      .onCloseRequested((event) => {
        if (isSetupWindow && !wizardActive) {
          event.preventDefault();
          void invoke("app_return_to_main_window");
          return;
        }

        event.preventDefault();
        void requestSystemCloseModal();
      })
      .then((off) => {
        unlistenCloseRequested = off;
      });

    return () => {
      unlistenCloseRequested?.();
    };
  }, [currentWindow, isSetupWindow, requestSystemCloseModal, wizardActive]);

  useEffect(() => {
    let unlistenQuitRequested: UnlistenFn | undefined;

    void listen("app://quit-requested", () => {
      showCloseModal(isPlayingRef.current ? "playing" : "normal");
    }).then((off) => {
      unlistenQuitRequested = off;
    });

    return () => {
      unlistenQuitRequested?.();
    };
  }, [showCloseModal]);

  useEffect(() => {
    setProbePlaying(false);
  }, [wizardActive]);

  useEffect(() => {
    if (wizardActive) {
      setActiveView("onboarding");
      return;
    }

    if (activeView === "onboarding") {
      setActiveView("overview");
    }
  }, [activeView, wizardActive]);

  const beginWizardPathsStep = useCallback(
    async (sessionOverride?: LauncherAccountSession | null) => {
      await runLockedAction("wizard:beginPaths", async () => {
        if (!settings) {
          return;
        }

        const accountSession =
          sessionOverride ?? (await refreshLauncherAccountSession());
        if (!accountSession?.authenticated) {
          setWaitingForLauncherPairLink(true);
          setError(
            "Sign in in browser first. Click the button below and complete /launcher/connect.",
          );
          return;
        }

        const selectedServer = accountSession.selectedServer;
        if (!selectedServer?.id) {
          setError("Select a server in browser before continuing setup.");
          return;
        }

        const next: AppSettings = {
          ...settings,
          selectedServerId: selectedServer.id,
          selectedServerSlug: selectedServer.slug,
          selectedServerName: selectedServer.name,
          selectedServerAddress: selectedServer.address,
          apiBaseUrl: null,
          profileLockUrl: null,
          pairingCode: null,
        };

        await saveSettings(next);
        await refreshLauncherAccountServers();
        setWaitingForLauncherPairLink(false);
        setWizardStep("paths");
        await startWizardDetection();
      });
    },
    [
      refreshLauncherAccountServers,
      refreshLauncherAccountSession,
      runLockedAction,
      saveSettings,
      settings,
      startWizardDetection,
    ],
  );

  useEffect(() => {
    let stopPairingListener: UnlistenFn | undefined;

    void listen<PairingLinkAppliedEvent>(
      "launcher://pairing-link-applied",
      (_event) => {
        void refreshLauncherAccountSession().then((session) => {
          if (!session?.authenticated) {
            return;
          }

          setWaitingForLauncherPairLink(false);
          void refreshLauncherAccountServers();
          if (isSetupWindow && wizardActive && wizardStep === "source") {
            setHint("Pairing link received. Continuing setup automatically.");
            void beginWizardPathsStep(session);
          }
        });
      },
    ).then((off) => {
      stopPairingListener = off;
    });

    return () => {
      stopPairingListener?.();
    };
  }, [
    beginWizardPathsStep,
    isSetupWindow,
    refreshLauncherAccountServers,
    refreshLauncherAccountSession,
    setHint,
    wizardActive,
    wizardStep,
  ]);

  const pickWizardManualLauncherPath = useCallback(async () => {
    await runLockedAction("wizard:pickLauncherPath", async () => {
      const picked = await invoke<string | null>("launcher_pick_manual_path");
      if (!picked) {
        return;
      }

      setWizardManualLauncherPath(picked);
      setWizardSelectedLauncherId("custom");
    });
  }, [runLockedAction]);

  const pickWizardMinecraftRootPath = useCallback(async () => {
    await runLockedAction("wizard:pickMinecraftPath", async () => {
      const picked = await invoke<string | null>(
        "minecraft_root_pick_manual_path",
      );
      if (!picked) {
        return;
      }

      setWizardMinecraftRootPath(picked);
    });
  }, [runLockedAction]);

  const continueWizardRuntimeStep = useCallback(async () => {
    await runLockedAction("wizard:continueRuntime", async () => {
      if (!settings) {
        return;
      }

      const selectedLauncherId = wizardSelectedLauncherId.trim() || null;
      const customLauncherPath =
        wizardSelectedLauncherId === "custom"
          ? wizardManualLauncherPath.trim()
          : null;

      if (selectedLauncherId === "custom" && !customLauncherPath) {
        setError(
          "Select a launcher executable/app path or choose a detected launcher.",
        );
        return;
      }

      const minecraftRoot = wizardMinecraftRootPath.trim();
      if (!minecraftRoot) {
        setError("Select a Minecraft launcher directory path.");
        return;
      }

      const keepDefaultRoot =
        wizardMinecraftRootStatus &&
        !wizardMinecraftRootStatus.usingOverride &&
        wizardMinecraftRootStatus.path === minecraftRoot;

      const next: AppSettings = {
        ...settings,
        installMode: "global",
        selectedLauncherId,
        customLauncherPath,
        minecraftRootOverride: keepDefaultRoot ? null : minecraftRoot,
      };

      await saveSettings(next);
      setWizardStep("runtime");
      try {
        await refreshVersionReadiness();
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        setVersionReadiness(fallbackVersionReadiness(message));
        setError(message);
      }
    });
  }, [
    fallbackVersionReadiness,
    refreshVersionReadiness,
    runLockedAction,
    saveSettings,
    settings,
    wizardManualLauncherPath,
    wizardMinecraftRootPath,
    wizardMinecraftRootStatus,
    wizardSelectedLauncherId,
  ]);

  const installFabricRuntime = useCallback(async () => {
    await runLockedAction("wizard:installRuntime", async () => {
      try {
        setError(null);
        const serverId = requireActiveServerId();
        const installed = await invoke<FabricRuntimeStatus>(
          "runtime_ensure_fabric",
          { serverId },
        );
        setWizardRuntimeStatus(installed);
        await refreshVersionReadiness();
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        setVersionReadiness(fallbackVersionReadiness(message));
        setError(message);
      }
    });
  }, [
    fallbackVersionReadiness,
    refreshVersionReadiness,
    requireActiveServerId,
    runLockedAction,
  ]);

  const continueWizardSyncStep = useCallback(async () => {
    await runLockedAction("wizard:continueSync", async () => {
      if (!versionReadiness) {
        setError("Readiness data not loaded.");
        return;
      }

      if (!versionReadiness.allowlisted) {
        setError(versionReadiness.guidance);
        return;
      }

      if (!versionReadiness.foundInMinecraftRootDir) {
        setError(
          "Install/ensure Fabric runtime and managed launcher version before continuing.",
        );
        return;
      }

      setWizardStep("sync");
      await refreshDashboardState();
      setScreen("ready");
    });
  }, [refreshDashboardState, runLockedAction, versionReadiness]);

  const completeWizard = useCallback(async () => {
    await runLockedAction("wizard:complete", async () => {
      if (!settings) {
        return;
      }

      setWizardSyncing(true);
      setError(null);

      try {
        await runSyncCycle(true, { suppressSyncScreen: true });

        const next: AppSettings = {
          ...settings,
          wizardCompleted: true,
          onboardingVersion: ONBOARDING_VERSION,
        };

        await saveSettings(next);
        setWizardActive(false);
        setHint("Setup complete. Use Sync to apply updates when needed.");
        setScreen("ready");

        if (isSetupWindow) {
          await invoke("app_return_to_main_window");
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setWizardSyncing(false);
      }
    });
  }, [isSetupWindow, runLockedAction, runSyncCycle, saveSettings, settings]);

  const returnToMainWindow = useCallback(async () => {
    await runLockedAction("window:returnMain", async () => {
      try {
        await invoke("app_return_to_main_window");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    });
  }, [runLockedAction]);

  const openSetupWindow = useCallback(async () => {
    await runLockedAction("window:openSetup", async () => {
      try {
        await invoke("app_open_setup_window");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    });
  }, [runLockedAction]);

  const cancelSession = useCallback(async () => {
    await runLockedAction("session:cancel", async () => {
      try {
        await invoke("session_restore_now");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    });
  }, [runLockedAction]);

  const openLauncherFromCompact = useCallback(async () => {
    await runLockedAction("launcher:open", async () => {
      if (compactPlaying || isSyncing) {
        return;
      }

      try {
        setError(null);
        setHint(null);
        const serverId = requireActiveServerId();
        const result = await invoke<OpenLauncherResponse>("launcher_open", {
          serverId,
        });

        if (result.session) {
          setSessionStatus(result.session);
        }

        if (!result.opened) {
          setHint(
            "No launcher executable was selected. Choose one in settings or set a custom path.",
          );
          return;
        }

        const message = result.bootstrap?.message
          ? `Launcher opened. ${result.bootstrap.message}`
          : "Launcher opened.";
        setHint(message);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    });
  }, [compactPlaying, isSyncing, requireActiveServerId, runLockedAction]);

  const updateLauncherSelection = useCallback(
    async (value: string) => {
      if (!settings) {
        return;
      }

      await saveSettings({ ...settings, selectedLauncherId: value || null });
      setHint(null);

      // Re-run bootstrap so the new launcher gets the instance files it needs.
      try {
        const serverId = requireActiveServerId();
        await invoke("runtime_ensure_fabric", { serverId });
      } catch {
        // Best-effort — don't surface bootstrap errors here.
      }
    },
    [requireActiveServerId, saveSettings, settings],
  );

  const updateCustomPath = useCallback(
    async (value: string) => {
      if (!settings) {
        return;
      }

      await saveSettings({
        ...settings,
        customLauncherPath: value,
        selectedLauncherId: "custom",
      });
      setHint(null);
    },
    [saveSettings, settings],
  );

  const pickManualLauncherFromSettings = useCallback(async () => {
    await runLockedAction("settings:pickLauncherPath", async () => {
      if (!settings) {
        return;
      }

      const picked = await invoke<string | null>("launcher_pick_manual_path");
      if (!picked) {
        return;
      }

      await saveSettings({
        ...settings,
        customLauncherPath: picked,
        selectedLauncherId: "custom",
      });
      setHint("Custom launcher path selected.");
    });
  }, [runLockedAction, saveSettings, settings]);

  const pickMinecraftRootFromSettings = useCallback(async () => {
    await runLockedAction("settings:pickMinecraftPath", async () => {
      if (!settings) {
        return;
      }

      const picked = await invoke<string | null>(
        "minecraft_root_pick_manual_path",
      );
      if (!picked) {
        return;
      }

      await saveSettings({ ...settings, minecraftRootOverride: picked });
      setHint("Minecraft root directory selected.");
    });
  }, [runLockedAction, saveSettings, settings]);

  const openLauncherBrowserLogin = useCallback(async () => {
    await runLockedAction("launcher:browserLogin", async () => {
      try {
        setError(null);
        const url = await invoke<string>("launcher_account_open_browser_login");
        setWaitingForLauncherPairLink(true);
        setHint(`Browser opened: ${url}`);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    });
  }, [runLockedAction]);

  const applyLauncherPairLink = useCallback(
    async (rawUrl: string) => {
      await runLockedAction("launcher:applyPairLink", async () => {
        const link = rawUrl.trim();
        if (!link) {
          setError("Paste a minerelay://pair link first.");
          return;
        }

        try {
          setError(null);
          const handled = await invoke<boolean>("launcher_pairing_apply_link", {
            url: link,
          });

          if (!handled) {
            setError("That URL is not a valid minerelay://pair link.");
            return;
          }

          setWaitingForLauncherPairLink(false);
          const session = await invoke<LauncherAccountSession>(
            "launcher_account_session_get",
          );
          setLauncherAccountSession(session);
          if (!session?.authenticated) {
            setError(
              "Pairing link was applied but launcher session is still unavailable.",
            );
            return;
          }

          await refreshLauncherAccountServers();
          if (isSetupWindow && wizardActive && wizardStep === "source") {
            setHint("Pairing link applied. Continuing setup.");
            await beginWizardPathsStep(session);
          } else {
            setHint("Pairing link applied.");
          }
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      });
    },
    [
      beginWizardPathsStep,
      isSetupWindow,
      refreshLauncherAccountServers,
      runLockedAction,
      setLauncherAccountSession,
      wizardActive,
      wizardStep,
    ],
  );

  const selectLauncherServer = useCallback(
    async (serverSlug: string) => {
      await runLockedAction("launcher:selectServer", async () => {
        try {
          setError(null);
          const selected = await invoke<LauncherAccountServer>(
            "launcher_account_select_server",
            { serverSlug },
          );
          setLauncherAccountSession((current) =>
            current
              ? {
                  ...current,
                  selectedServer: selected,
                }
              : current,
          );
          await refreshLauncherAccountServers();
          await runSyncCycle(false);
          await refreshLauncherServerControls();
          setHint(`Selected server: ${selected.name}`);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      });
    },
    [
      refreshLauncherAccountServers,
      refreshLauncherServerControls,
      runLockedAction,
      runSyncCycle,
    ],
  );

  const logoutLauncherAccount = useCallback(async () => {
    await runLockedAction("launcher:logout", async () => {
      try {
        await invoke("launcher_account_logout");
        setLauncherAccountSession(null);
        setLauncherAccountServers([]);
        setLauncherServerControls(null);
        setCatalog(null);
        setPlan(null);
        setVersionReadiness(null);
        setWaitingForLauncherPairLink(false);
        setHint("Logged out from launcher account session.");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    });
  }, [runLockedAction]);

  const sourceLabel =
    settings?.selectedServerName ??
    launcherAccountSession?.selectedServer.name ??
    settings?.selectedServerSlug ??
    launcherAccountSession?.selectedServer.slug ??
    "No server selected";

  return {
    screen,
    setScreen,
    isChecking,
    setIsChecking,
    settings,
    setSettings,
    launchers,
    setLaunchers,
    instance,
    setInstance,
    sessionStatus,
    setSessionStatus,
    versionReadiness,
    setVersionReadiness,
    catalog,
    setCatalog,
    plan,
    setPlan,
    sync,
    setSync,
    error,
    setError,
    hint,
    setHint,
    launcherUpdate,
    setLauncherUpdate,
    launcherAppVersion,
    setLauncherAppVersion,
    isCheckingLauncherUpdate,
    setIsCheckingLauncherUpdate,
    isInstallingLauncherUpdate,
    setIsInstallingLauncherUpdate,
    launcherUpdateNotice,
    setLauncherUpdateNotice,
    launcherServerControls,
    setLauncherServerControls,
    launcherAccountSession,
    setLauncherAccountSession,
    launcherAccountServers,
    setLauncherAccountServers,
    waitingForLauncherPairLink,
    setWaitingForLauncherPairLink,
    isServerActionBusy,
    setIsServerActionBusy,
    launcherStreamStatus,
    setLauncherStreamStatus,
    launcherStreamRetryCount,
    setLauncherStreamRetryCount,
    launcherStreamRetryCountdownSec,
    setLauncherStreamRetryCountdownSec,
    lastCheckAt,
    setLastCheckAt,
    nextCheckAt,
    setNextCheckAt,
    wizardActive,
    setWizardActive,
    wizardStep,
    setWizardStep,
    activeView,
    setActiveView,
    wizardProgress,
    setWizardProgress,
    wizardDetection,
    setWizardDetection,
    wizardSelectedLauncherId,
    setWizardSelectedLauncherId,
    wizardManualLauncherPath,
    setWizardManualLauncherPath,
    wizardMinecraftRootPath,
    setWizardMinecraftRootPath,
    wizardMinecraftRootStatus,
    setWizardMinecraftRootStatus,
    wizardRuntimeStatus,
    setWizardRuntimeStatus,
    wizardSyncing,
    setWizardSyncing,
    probePlaying,
    setProbePlaying,
    toasts,
    setToasts,
    brokenLogoUrls,
    setBrokenLogoUrls,
    progressPercent,
    hasSyncTotal,
    syncHasUnknownTotal,
    isSyncing,
    syncBytesLabel,
    hasFancyMenuMod,
    fancyMenuMode,
    hasFancyMenuCustomBundle,
    sessionActive,
    isPlaying,
    compactPlaying,
    serverInitial,
    markLogoAsBroken,
    canRenderLogo,
    pushToast,
    saveSettings,
    loadSettingsAndLaunchers,
    refreshSessionStatus,
    refreshLauncherAccountSession,
    refreshLauncherAccountServers,
    refreshVersionReadiness,
    refreshDashboardState,
    executeSyncApply,
    installLauncherUpdate,
    checkLauncherUpdate,
    runSyncCycle,
    startWizardDetection,
    bootstrap,
    installFabricRuntime,
    continueWizardSyncStep,
    completeWizard,
    cancelSession,
    returnToMainWindow,
    openSetupWindow,
    openLauncherFromCompact,
    updateLauncherSelection,
    updateCustomPath,
    pickManualLauncherFromSettings,
    pickMinecraftRootFromSettings,
    openLauncherBrowserLogin,
    applyLauncherPairLink,
    selectLauncherServer,
    logoutLauncherAccount,
    beginWizardPathsStep,
    continueWizardRuntimeStep,
    pickWizardManualLauncherPath,
    pickWizardMinecraftRootPath,
    sourceLabel,
    activeServerId,
    isApiSourceMode,
    isWindows,
    refreshLauncherServerControls,
    runLauncherServerAction,
    retryLauncherServerStreamNow,
    isActionBusy,
    currentWindow,
    isSetupWindow,
    isCompactWindow,
    contextMenu,
    handleContextMenuRefresh,
    closeModalOpen,
    closeModalVariant,
    handleCloseModalQuit,
    handleCloseModalKeepInBackground,
    handleCloseModalCancel,
    APP_NAME,
    SERVER_ID: activeServerId || LEGACY_SERVER_ID,
    diskConflictReport,
    checkDiskConflicts,
    fixDiskConflicts,
    dismissDiskConflictReport,
    fixConflictsResult,
    dismissFixConflictsResult,
  };
}
