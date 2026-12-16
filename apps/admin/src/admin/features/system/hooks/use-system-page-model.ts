"use client";

import { useCallback, useEffect, useState } from "react";

import { requestJson } from "@/admin/client/http";
import type {
  AllowlistEntryPayload,
  SystemRoleAssignmentPayload,
  SystemRoleName,
  SystemSettingsPayload,
  SystemUserSearchPayload,
} from "@/admin/client/types";

type StatusTone = "idle" | "ok" | "error";

const DEFAULT_STATUS = {
  text: "",
  tone: "idle" as StatusTone,
};

type SettingsDraft = {
  defaultServerLimit: string;
  inviteLinkTtlHours: string;
  featureDiscordAutoInviteEnabled: boolean;
  featurePublicServerJoinEnabled: boolean;
};

const EMPTY_SETTINGS: SettingsDraft = {
  defaultServerLimit: "5",
  inviteLinkTtlHours: "168",
  featureDiscordAutoInviteEnabled: true,
  featurePublicServerJoinEnabled: false,
};

export function useSystemPageModel() {
  const [canRead, setCanRead] = useState(true);
  const [settings, setSettings] = useState<SettingsDraft>(EMPTY_SETTINGS);
  const [allowlist, setAllowlist] = useState<AllowlistEntryPayload[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<
    SystemRoleAssignmentPayload[]
  >([]);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState<
    SystemUserSearchPayload[]
  >([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [newAllowlist, setNewAllowlist] = useState({
    email: "",
    discordUserId: "",
  });
  const [isBusy, setIsBusy] = useState({
    loading: false,
    saving: false,
    adding: false,
    searchingUsers: false,
    assigningRole: false,
    revokingRole: false,
  });
  const [status, setStatus] = useState(DEFAULT_STATUS);

  const setStatusMessage = useCallback((text: string, tone: StatusTone) => {
    setStatus({ text, tone });
  }, []);

  const hydrateSettings = useCallback((payload: SystemSettingsPayload) => {
    setSettings({
      defaultServerLimit: String(payload.defaultServerLimit),
      inviteLinkTtlHours: String(payload.inviteLinkTtlHours),
      featureDiscordAutoInviteEnabled: payload.featureDiscordAutoInviteEnabled,
      featurePublicServerJoinEnabled: payload.featurePublicServerJoinEnabled,
    });
  }, []);

  const load = useCallback(async () => {
    setIsBusy((current) => ({ ...current, loading: true }));
    try {
      const [settingsPayload, allowlistPayload, rolesPayload] =
        await Promise.all([
          requestJson<SystemSettingsPayload>("/v1/system/settings", "GET"),
          requestJson<AllowlistEntryPayload[]>("/v1/system/allowlist", "GET"),
          requestJson<SystemRoleAssignmentPayload[]>("/v1/system/roles", "GET"),
        ]);
      hydrateSettings(settingsPayload);
      setAllowlist(allowlistPayload);
      setRoleAssignments(rolesPayload);
      setCanRead(true);
      setStatus(DEFAULT_STATUS);
    } catch (error) {
      setCanRead(false);
      setStatusMessage(
        (error as Error).message || "System access denied.",
        "error",
      );
    } finally {
      setIsBusy((current) => ({ ...current, loading: false }));
    }
  }, [hydrateSettings, setStatusMessage]);

  const loadRoleAssignments = useCallback(async () => {
    try {
      const payload = await requestJson<SystemRoleAssignmentPayload[]>(
        "/v1/system/roles",
        "GET",
      );
      setRoleAssignments(payload);
    } catch (error) {
      setStatusMessage(
        (error as Error).message || "Failed to load system roles.",
        "error",
      );
    }
  }, [setStatusMessage]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSettings = useCallback(async () => {
    const defaultServerLimit = Number(settings.defaultServerLimit);
    const inviteLinkTtlHours = Number(settings.inviteLinkTtlHours);
    if (
      !Number.isFinite(defaultServerLimit) ||
      defaultServerLimit < 1 ||
      !Number.isFinite(inviteLinkTtlHours) ||
      inviteLinkTtlHours < 1
    ) {
      setStatusMessage(
        "Use valid numeric values for system settings.",
        "error",
      );
      return;
    }

    setIsBusy((current) => ({ ...current, saving: true }));
    try {
      const payload = await requestJson<SystemSettingsPayload>(
        "/v1/system/settings",
        "PATCH",
        {
          defaultServerLimit,
          inviteLinkTtlHours,
          featureDiscordAutoInviteEnabled:
            settings.featureDiscordAutoInviteEnabled,
          featurePublicServerJoinEnabled:
            settings.featurePublicServerJoinEnabled,
        },
      );
      hydrateSettings(payload);
      setStatusMessage("System settings saved.", "ok");
    } catch (error) {
      setStatusMessage(
        (error as Error).message || "Failed to save system settings.",
        "error",
      );
    } finally {
      setIsBusy((current) => ({ ...current, saving: false }));
    }
  }, [hydrateSettings, setStatusMessage, settings]);

  const addAllowlistEntry = useCallback(async () => {
    const email = newAllowlist.email.trim();
    const discordUserId = newAllowlist.discordUserId.trim();
    if (!email && !discordUserId) {
      setStatusMessage("Provide email or Discord user id.", "error");
      return;
    }

    setIsBusy((current) => ({ ...current, adding: true }));
    try {
      const created = await requestJson<AllowlistEntryPayload>(
        "/v1/system/allowlist",
        "POST",
        {
          ...(email ? { email } : {}),
          ...(discordUserId ? { discordUserId } : {}),
        },
      );
      setAllowlist((current) => [created, ...current]);
      setNewAllowlist({ email: "", discordUserId: "" });
      setStatusMessage("Allowlist entry added.", "ok");
    } catch (error) {
      setStatusMessage(
        (error as Error).message || "Failed to add allowlist entry.",
        "error",
      );
    } finally {
      setIsBusy((current) => ({ ...current, adding: false }));
    }
  }, [newAllowlist.discordUserId, newAllowlist.email, setStatusMessage]);

  const revokeAllowlistEntry = useCallback(
    async (entryId: string) => {
      try {
        await requestJson<{ revoked: boolean }>(
          `/v1/system/allowlist/${encodeURIComponent(entryId)}`,
          "DELETE",
        );
        setAllowlist((current) =>
          current.filter((entry) => entry.id !== entryId),
        );
        setStatusMessage("Allowlist entry revoked.", "ok");
      } catch (error) {
        setStatusMessage(
          (error as Error).message || "Failed to revoke allowlist entry.",
          "error",
        );
      }
    },
    [setStatusMessage],
  );

  const searchUsers = useCallback(async () => {
    setIsBusy((current) => ({ ...current, searchingUsers: true }));
    try {
      const query = userSearchQuery.trim();
      const searchUrl = query
        ? `/v1/system/users?query=${encodeURIComponent(query)}`
        : "/v1/system/users";
      const users = await requestJson<SystemUserSearchPayload[]>(
        searchUrl,
        "GET",
      );
      setUserSearchResults(users);
      if (users.length === 0) {
        setSelectedUserId(null);
      } else if (!users.some((user) => user.id === selectedUserId)) {
        setSelectedUserId(users[0]?.id ?? null);
      }
      setStatus(DEFAULT_STATUS);
    } catch (error) {
      setStatusMessage(
        (error as Error).message || "Failed to search users.",
        "error",
      );
    } finally {
      setIsBusy((current) => ({ ...current, searchingUsers: false }));
    }
  }, [selectedUserId, setStatusMessage, userSearchQuery]);

  const assignSystemRole = useCallback(
    async (role: SystemRoleName) => {
      if (!selectedUserId) {
        setStatusMessage("Select a user first.", "error");
        return;
      }

      setIsBusy((current) => ({ ...current, assigningRole: true }));
      try {
        await requestJson<SystemRoleAssignmentPayload>(
          "/v1/system/roles",
          "POST",
          {
            userId: selectedUserId,
            role,
          },
        );
        await loadRoleAssignments();
        setStatusMessage("System role assigned.", "ok");
      } catch (error) {
        setStatusMessage(
          (error as Error).message || "Failed to assign system role.",
          "error",
        );
      } finally {
        setIsBusy((current) => ({ ...current, assigningRole: false }));
      }
    },
    [loadRoleAssignments, selectedUserId, setStatusMessage],
  );

  const revokeSystemRole = useCallback(
    async (userId: string, role: SystemRoleName) => {
      setIsBusy((current) => ({ ...current, revokingRole: true }));
      try {
        await requestJson<{ revoked: boolean }>(
          `/v1/system/roles/${encodeURIComponent(userId)}/${encodeURIComponent(role)}`,
          "DELETE",
        );
        await loadRoleAssignments();
        setStatusMessage("System role revoked.", "ok");
      } catch (error) {
        setStatusMessage(
          (error as Error).message || "Failed to revoke system role.",
          "error",
        );
      } finally {
        setIsBusy((current) => ({ ...current, revokingRole: false }));
      }
    },
    [loadRoleAssignments, setStatusMessage],
  );

  return {
    canRead,
    settings,
    setSettings,
    allowlist,
    roleAssignments,
    userSearchQuery,
    setUserSearchQuery,
    userSearchResults,
    selectedUserId,
    setSelectedUserId,
    newAllowlist,
    setNewAllowlist,
    isBusy,
    status,
    load,
    saveSettings,
    addAllowlistEntry,
    revokeAllowlistEntry,
    searchUsers,
    assignSystemRole,
    revokeSystemRole,
  };
}
