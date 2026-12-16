"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

import { requestJson } from "@/admin/client/http";
import type {
  CreateServerInvitePayload,
  ServerInviteRecord,
  ServerInviteRole,
} from "@/admin/client/types";
import { getServerSlugForPath } from "@/admin/shared/domain/admin-view";

type StatusTone = "idle" | "ok" | "error";

const DEFAULT_STATUS = {
  text: "",
  tone: "idle" as StatusTone,
};

type CreateInviteFormState = {
  type: "username" | "link";
  targetUsername: string;
  role: Exclude<ServerInviteRole, "owner">;
  addAsPlayer: boolean;
  playerOnly: boolean;
};

const DEFAULT_FORM: CreateInviteFormState = {
  type: "username",
  targetUsername: "",
  role: "guest",
  addAsPlayer: false,
  playerOnly: false,
};

function buildInviteLink(token: string): string {
  return `${window.location.origin}/invite/${encodeURIComponent(token)}`;
}

export function useInvitesPageModel() {
  const pathname = usePathname();
  const serverSlug = getServerSlugForPath(pathname);
  const [invites, setInvites] = useState<ServerInviteRecord[]>([]);
  const [form, setForm] = useState<CreateInviteFormState>(DEFAULT_FORM);
  const [isBusy, setIsBusy] = useState({
    loading: false,
    creating: false,
  });
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [latestInviteLink, setLatestInviteLink] = useState<string | null>(null);

  const setStatusMessage = useCallback((text: string, tone: StatusTone) => {
    setStatus({ text, tone });
  }, []);

  const loadInvites = useCallback(async () => {
    if (!serverSlug) {
      setInvites([]);
      setStatus(DEFAULT_STATUS);
      return;
    }

    setIsBusy((current) => ({ ...current, loading: true }));
    try {
      const payload = await requestJson<ServerInviteRecord[]>(
        `/v1/s/${encodeURIComponent(serverSlug)}/invites`,
        "GET",
      );
      setInvites(payload);
      setStatus(DEFAULT_STATUS);
    } catch (error) {
      setStatusMessage(
        (error as Error).message || "Failed to load pending invites.",
        "error",
      );
    } finally {
      setIsBusy((current) => ({ ...current, loading: false }));
    }
  }, [serverSlug, setStatusMessage]);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  const createInvite = useCallback(async () => {
    if (!serverSlug) {
      setStatusMessage(
        "Select a server first before creating invitations.",
        "error",
      );
      return;
    }

    const targetUsername = form.targetUsername.trim();
    if (form.type === "username" && targetUsername.length === 0) {
      setStatusMessage("Username is required for username invites.", "error");
      return;
    }

    setIsBusy((current) => ({ ...current, creating: true }));
    try {
      const payload = {
        type: form.type,
        ...(form.type === "username" ? { targetUsername } : {}),
        ...(form.playerOnly ? {} : { role: form.role }),
        playerOnly: form.playerOnly,
        addAsPlayer: form.playerOnly
          ? true
          : form.role === "admin" || form.addAsPlayer,
      };

      const created = await requestJson<CreateServerInvitePayload>(
        `/v1/s/${encodeURIComponent(serverSlug)}/invites`,
        "POST",
        payload,
      );

      setLatestInviteLink(
        created.inviteToken ? buildInviteLink(created.inviteToken) : null,
      );
      setForm((current) => ({
        ...current,
        targetUsername: "",
      }));

      await loadInvites();
      setStatusMessage("Invitation created.", "ok");
    } catch (error) {
      setStatusMessage(
        (error as Error).message || "Failed to create invitation.",
        "error",
      );
    } finally {
      setIsBusy((current) => ({ ...current, creating: false }));
    }
  }, [form, loadInvites, serverSlug, setStatusMessage]);

  const revokeInvite = useCallback(
    async (inviteId: string) => {
      if (!serverSlug) {
        return;
      }

      try {
        await requestJson<{ revoked: boolean }>(
          `/v1/s/${encodeURIComponent(serverSlug)}/invites/${encodeURIComponent(inviteId)}`,
          "DELETE",
        );
        setInvites((current) =>
          current.filter((invite) => invite.id !== inviteId),
        );
        setStatusMessage("Invitation revoked.", "ok");
      } catch (error) {
        setStatusMessage(
          (error as Error).message || "Failed to revoke invitation.",
          "error",
        );
      }
    },
    [serverSlug, setStatusMessage],
  );

  const copyInviteLink = useCallback(async () => {
    if (!latestInviteLink) {
      return;
    }

    try {
      await navigator.clipboard.writeText(latestInviteLink);
      setStatusMessage("Invite link copied.", "ok");
    } catch {
      setStatusMessage(
        "Failed to copy invite link. Select and copy it manually.",
        "error",
      );
    }
  }, [latestInviteLink, setStatusMessage]);

  const canSubmit = useMemo(() => {
    if (form.type === "username" && form.targetUsername.trim().length === 0) {
      return false;
    }
    return !isBusy.creating;
  }, [form.targetUsername, form.type, isBusy.creating]);

  return {
    serverSlug,
    invites,
    form,
    setForm,
    isBusy,
    status,
    latestInviteLink,
    canSubmit,
    loadInvites,
    createInvite,
    copyInviteLink,
    revokeInvite,
  };
}
