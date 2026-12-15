"use client";

import { useCallback, useState } from "react";

import { requestJson } from "@/admin/client/http";
import type { AcceptServerInvitePayload } from "@/admin/client/types";

export type InviteAcceptState =
  | { phase: "idle" }
  | { phase: "accepting" }
  | { phase: "accepted"; serverSlug: string | null; canManageServer: boolean }
  | { phase: "error"; message: string };

function canManage(payload: AcceptServerInvitePayload): boolean {
  return !payload.playerOnly && !!payload.role && payload.role !== "guest";
}

/**
 * Acceptance is an explicit user action, never automatic on page load, so link
 * previews or prefetchers cannot join a server on someone's behalf.
 */
export function useInviteAcceptModel(token: string) {
  const [state, setState] = useState<InviteAcceptState>({ phase: "idle" });

  const accept = useCallback(async () => {
    setState({ phase: "accepting" });
    try {
      const payload = await requestJson<AcceptServerInvitePayload>(
        "/v1/invites/accept",
        "POST",
        { token },
      );
      setState({
        phase: "accepted",
        serverSlug: payload.serverSlug,
        canManageServer: canManage(payload),
      });
    } catch (error) {
      setState({
        phase: "error",
        message: (error as Error).message || "Failed to accept invitation.",
      });
    }
  }, [token]);

  return { state, accept };
}
