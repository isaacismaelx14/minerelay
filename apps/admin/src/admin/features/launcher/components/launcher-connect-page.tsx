"use client";

import { useState } from "react";

import { Button, Card } from "@minerelay/ui";
import { requestJson } from "@/admin/client/http";
import type { LauncherPairingClaimIssuePayload } from "@/admin/client/types";

type ConnectState = {
  submitting: boolean;
  error: string | null;
  message: string | null;
};

export function LauncherConnectPage() {
  const [state, setState] = useState<ConnectState>({
    submitting: false,
    error: null,
    message: null,
  });
  const [latestDeepLink, setLatestDeepLink] = useState<string | null>(null);
  const canConnect = !state.submitting;

  const handleConnect = async () => {
    setState((current) => ({
      ...current,
      submitting: true,
      error: null,
      message: null,
    }));

    try {
      const claim = await requestJson<LauncherPairingClaimIssuePayload>(
        "/v1/account/launcher/pairing/claims",
        "POST",
        {},
      );

      setLatestDeepLink(claim.deepLink);
      setState((current) => ({
        ...current,
        submitting: false,
        error: null,
        message:
          "Pairing link created. If launcher did not open, use the deep-link button below.",
      }));

      window.location.href = claim.deepLink;
    } catch (error) {
      setState((current) => ({
        ...current,
        submitting: false,
        error:
          (error as Error).message ||
          "Failed to create launcher pairing claim.",
        message: null,
      }));
    }
  };

  const openDeepLinkAgain = () => {
    if (!latestDeepLink) {
      return;
    }
    window.location.href = latestDeepLink;
  };

  const copyDeepLink = async () => {
    if (!latestDeepLink) {
      return;
    }

    try {
      await navigator.clipboard.writeText(latestDeepLink);
      setState((current) => ({
        ...current,
        error: null,
        message:
          "Deep-link copied. Paste it into launcher if protocol handoff is blocked.",
      }));
    } catch {
      setState((current) => ({
        ...current,
        error:
          "Failed to copy deep-link. Copy it manually from the button target URL.",
        message: null,
      }));
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(81,200,120,0.22),rgba(8,10,16,0.95)_55%)] px-4 py-10 text-white">
      <div className="mx-auto grid w-full max-w-2xl gap-5">
        <Card className="grid gap-4 border border-white/[0.12] bg-[rgba(7,10,18,0.86)] p-6">
          <header className="grid gap-1">
            <h1 className="m-0 text-2xl font-semibold tracking-tight">
              Connect Launcher
            </h1>
            <p className="m-0 text-sm text-white/70">
              Authenticate and issue a secure pairing deep-link. Server
              selection happens inside launcher after sign-in.
            </p>
          </header>

          {state.error ? (
            <p className="m-0 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {state.error}
            </p>
          ) : null}

          {state.message ? (
            <p className="m-0 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
              {state.message}
            </p>
          ) : null}

          <div className="grid gap-2">
            <Button
              size="lg"
              className="w-full"
              onClick={() => void handleConnect()}
              disabled={!canConnect}
            >
              {state.submitting ? "Opening Launcher..." : "Open Launcher"}
            </Button>
            {latestDeepLink ? (
              <div className="grid gap-2">
                <Button
                  size="md"
                  variant="outline"
                  className="w-full border-white/25 text-white hover:not-disabled:bg-white/10"
                  onClick={openDeepLinkAgain}
                >
                  Open Deep Link Again
                </Button>
                <Button
                  size="md"
                  variant="outline"
                  className="w-full border-white/25 text-white hover:not-disabled:bg-white/10"
                  onClick={() => void copyDeepLink()}
                >
                  Copy Deep Link
                </Button>
              </div>
            ) : null}
          </div>
        </Card>
      </div>
    </main>
  );
}
